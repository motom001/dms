/*
 * werkzeug-grenzen.exe (#1959): startet ein Dokumentwerkzeug unter Windows begrenzt und ohne Netz – das Gegenstück zu
 * deploy/image/werkzeug-grenzen.sh (ulimit) und ohne-netz.c (seccomp) im Image.
 *
 *   werkzeug-grenzen <speicher-kb|""> <rechenzeit-s> <dateigroesse-bloecke> <programm> [argumente …]
 *   werkzeug-grenzen --stand <speicher-kb|""> <rechenzeit-s> <dateigroesse-bloecke>
 *   werkzeug-grenzen --vorbereiten lesen|schreiben <ordner> …
 *
 * Grenzen über ein Job-Objekt (Windows kennt kein ulimit):
 *  - Arbeitsspeicher je Prozess (JOB_OBJECT_LIMIT_PROCESS_MEMORY, zugesagter Speicher): Eine Anforderung darüber
 *    scheitert, poppler meldet dann „Out of memory“ wie unter Linux.
 *  - Rechenzeit je Prozess (JOB_OBJECT_LIMIT_PROCESS_TIME): danach beendet Windows das Programm.
 *  - Höchstens vier Prozesse, keine Fenster, keine Zwischenablage, kein Abmelden (UI-Grenzen).
 *  - Endet dieses Programm (auch hart, wenn Ablago es beendet), endet das Werkzeug mit (KILL_ON_JOB_CLOSE).
 *  Eine Grenze für die Größe geschriebener Dateien gibt es unter Windows nicht; `--stand` meldet sie als unbegrenzt.
 *
 * Ohne Netz über einen AppContainer ohne Fähigkeiten (wie Browser ihre Inhalte abschotten): kein Internet, kein
 * Heimnetz, kein localhost. Der Container sieht nur Dateien, die ihm ausdrücklich freigegeben sind – das sind der
 * Arbeitsordner der Werkzeuge (schreiben) und die Ordner der Programme (lesen); beides erledigt `--vorbereiten`, das
 * Ablago beim Start aufruft. Ein- und Ausgaben laufen ohnehin über den Arbeitsordner oder die Standardkanäle.
 * Lässt sich der AppContainer nicht anlegen, startet das Werkzeug nicht (Code 126) – lieber kein Ergebnis als eins
 * mit Netz.
 *
 * Gebaut mit mingw-w64 (`gcc -municode … -luserenv -ladvapi32 -lws2_32`, .github/workflows/windows.yml), Teil des Installers (#1961) unter bin\.
 */
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <aclapi.h>
#include <sddl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <userenv.h>
#include <wchar.h>

static const wchar_t *CONTAINER = L"Ablago.Werkzeuge";

static PSID container_sid(void) {
  PSID sid = NULL;
  HRESULT hr = CreateAppContainerProfile(CONTAINER, L"Ablago Dokumentwerkzeuge",
                                         L"PDF-Werkzeuge von Ablago, ohne Netz", NULL, 0, &sid);
  if (hr == HRESULT_FROM_WIN32(ERROR_ALREADY_EXISTS)) hr = DeriveAppContainerSidFromAppContainerName(CONTAINER, &sid);
  return SUCCEEDED(hr) ? sid : NULL;
}

/* Ein Argument nach den Regeln von CommandLineToArgvW anhängen (Anführungszeichen, Backslashes davor verdoppeln). */
static wchar_t *haenge_an(wchar_t *p, const wchar_t *a) {
  int noetig = (*a == L'\0') || wcspbrk(a, L" \t\n\v\"") != NULL;
  if (!noetig) {
    size_t n = wcslen(a);
    memcpy(p, a, n * sizeof(wchar_t));
    return p + n;
  }
  *p++ = L'"';
  for (;;) {
    size_t bs = 0;
    while (*a == L'\\') { a++; bs++; }
    if (*a == L'\0') {
      for (size_t i = 0; i < bs * 2; i++) *p++ = L'\\';
      break;
    }
    if (*a == L'"') {
      for (size_t i = 0; i < bs * 2 + 1; i++) *p++ = L'\\';
      *p++ = *a++;
    } else {
      for (size_t i = 0; i < bs; i++) *p++ = L'\\';
      *p++ = *a++;
    }
  }
  *p++ = L'"';
  return p;
}

static wchar_t *befehlszeile(int n, wchar_t **args) {
  size_t laenge = 1;
  for (int i = 0; i < n; i++) laenge += wcslen(args[i]) * 2 + 3;
  wchar_t *z = calloc(laenge, sizeof(wchar_t));
  if (!z) return NULL;
  wchar_t *p = z;
  for (int i = 0; i < n; i++) {
    if (i) *p++ = L' ';
    p = haenge_an(p, args[i]);
  }
  *p = L'\0';
  return z;
}

static unsigned long long zahl(const wchar_t *s) {
  if (!s || !*s) return 0;
  return wcstoull(s, NULL, 10);
}

/*
 * Als Windows-Dienst (#1962) läuft Ablago in einer eigenen, nicht interaktiven Fensterstation. Anders als WinSta0 lässt
 * sie keine AppContainer zu – das Werkzeug scheitert dann schon beim Laden (STATUS_DLL_INIT_FAILED). Darum dem
 * AppContainer Zugriff auf Fensterstation und Desktop dieses Prozesses geben; in WinSta0 ist das nicht nötig.
 */
static void erlaube_fenster(PSID sid) {
  HWINSTA ws = GetProcessWindowStation();
  wchar_t name[256] = L"";
  if (!ws || !GetUserObjectInformationW(ws, UOI_NAME, name, sizeof name, NULL) || !_wcsicmp(name, L"WinSta0")) return;
  HANDLE ziele[2] = {ws, GetThreadDesktop(GetCurrentThreadId())};
  DWORD rechte[2] = {WINSTA_ACCESSGLOBALATOMS | WINSTA_ENUMDESKTOPS | WINSTA_READATTRIBUTES | READ_CONTROL,
                     DESKTOP_READOBJECTS | DESKTOP_CREATEWINDOW | DESKTOP_CREATEMENU | DESKTOP_HOOKCONTROL |
                         DESKTOP_ENUMERATE | DESKTOP_WRITEOBJECTS | READ_CONTROL};
  for (int i = 0; i < 2; i++) {
    PACL alt = NULL, neu = NULL;
    PSECURITY_DESCRIPTOR sd = NULL;
    if (!ziele[i] || GetSecurityInfo(ziele[i], SE_WINDOW_OBJECT, DACL_SECURITY_INFORMATION, NULL, NULL, &alt, NULL, &sd))
      continue;
    EXPLICIT_ACCESSW ea;
    ZeroMemory(&ea, sizeof ea);
    ea.grfAccessPermissions = rechte[i];
    ea.grfAccessMode = GRANT_ACCESS;
    ea.Trustee.TrusteeForm = TRUSTEE_IS_SID;
    ea.Trustee.TrusteeType = TRUSTEE_IS_WELL_KNOWN_GROUP;
    ea.Trustee.ptstrName = (LPWSTR)sid;
    DWORD e = SetEntriesInAclW(1, &ea, alt, &neu);
    if (e == ERROR_SUCCESS) e = SetSecurityInfo(ziele[i], SE_WINDOW_OBJECT, DACL_SECURITY_INFORMATION, NULL, NULL, neu, NULL);
    if (e != ERROR_SUCCESS) fwprintf(stderr, L"werkzeug-grenzen: %ls für den AppContainer nicht freigegeben (%lu)\n", i ? L"Desktop" : name, e);
    if (neu) LocalFree(neu);
    if (sd) LocalFree(sd);
  }
}

/* Startet args[0] (voller Pfad) im Job-Objekt und im AppContainer, wartet und gibt den Code des Programms zurück. */
static int starte(int n, wchar_t **args, unsigned long long kb, unsigned long long cpu_s) {
  HANDLE job = CreateJobObjectW(NULL, NULL);
  if (!job) {
    fwprintf(stderr, L"werkzeug-grenzen: Job-Objekt nicht angelegt (%lu)\n", GetLastError());
    return 126;
  }
  JOBOBJECT_EXTENDED_LIMIT_INFORMATION li;
  ZeroMemory(&li, sizeof li);
  li.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | JOB_OBJECT_LIMIT_DIE_ON_UNHANDLED_EXCEPTION |
                                        JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
  li.BasicLimitInformation.ActiveProcessLimit = 4;
  if (kb) {
    li.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    li.ProcessMemoryLimit = (SIZE_T)(kb * 1024ULL);
  }
  if (cpu_s) {
    li.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PROCESS_TIME;
    li.BasicLimitInformation.PerProcessUserTimeLimit.QuadPart = (LONGLONG)(cpu_s * 10000000ULL);
  }
  JOBOBJECT_BASIC_UI_RESTRICTIONS ui = {JOB_OBJECT_UILIMIT_DESKTOP | JOB_OBJECT_UILIMIT_DISPLAYSETTINGS |
                                        JOB_OBJECT_UILIMIT_EXITWINDOWS | JOB_OBJECT_UILIMIT_GLOBALATOMS |
                                        JOB_OBJECT_UILIMIT_HANDLES | JOB_OBJECT_UILIMIT_READCLIPBOARD |
                                        JOB_OBJECT_UILIMIT_SYSTEMPARAMETERS | JOB_OBJECT_UILIMIT_WRITECLIPBOARD};
  if (!SetInformationJobObject(job, JobObjectExtendedLimitInformation, &li, sizeof li) ||
      !SetInformationJobObject(job, JobObjectBasicUIRestrictions, &ui, sizeof ui)) {
    fwprintf(stderr, L"werkzeug-grenzen: Grenzen nicht gesetzt (%lu)\n", GetLastError());
    return 126;
  }

  PSID sid = container_sid();
  if (!sid) {
    fwprintf(stderr, L"werkzeug-grenzen: AppContainer nicht angelegt – Werkzeug startet nicht ohne Netzsperre\n");
    return 126;
  }
  erlaube_fenster(sid);
  SECURITY_CAPABILITIES sc;
  ZeroMemory(&sc, sizeof sc);
  sc.AppContainerSid = sid;

  SIZE_T groesse = 0;
  InitializeProcThreadAttributeList(NULL, 1, 0, &groesse);
  LPPROC_THREAD_ATTRIBUTE_LIST attr = (LPPROC_THREAD_ATTRIBUTE_LIST)HeapAlloc(GetProcessHeap(), 0, groesse);
  if (!attr || !InitializeProcThreadAttributeList(attr, 1, 0, &groesse) ||
      !UpdateProcThreadAttribute(attr, 0, PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES, &sc, sizeof sc, NULL, NULL)) {
    fwprintf(stderr, L"werkzeug-grenzen: Startattribute nicht gesetzt (%lu)\n", GetLastError());
    return 126;
  }

  STARTUPINFOEXW si;
  ZeroMemory(&si, sizeof si);
  si.StartupInfo.cb = sizeof si;
  si.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
  si.StartupInfo.hStdInput = GetStdHandle(STD_INPUT_HANDLE);
  si.StartupInfo.hStdOutput = GetStdHandle(STD_OUTPUT_HANDLE);
  si.StartupInfo.hStdError = GetStdHandle(STD_ERROR_HANDLE);
  si.lpAttributeList = attr;

  wchar_t *zeile = befehlszeile(n, args);
  PROCESS_INFORMATION pi;
  ZeroMemory(&pi, sizeof pi);
  if (!zeile || !CreateProcessW(args[0], zeile, NULL, NULL, TRUE,
                                CREATE_SUSPENDED | EXTENDED_STARTUPINFO_PRESENT | CREATE_NO_WINDOW, NULL, NULL,
                                &si.StartupInfo, &pi)) {
    DWORD e = GetLastError();
    fwprintf(stderr, L"werkzeug-grenzen: %ls startet nicht (%lu)\n", args[0], e);
    return (e == ERROR_FILE_NOT_FOUND || e == ERROR_PATH_NOT_FOUND) ? 127 : 126;
  }
  if (!AssignProcessToJobObject(job, pi.hProcess)) {
    fwprintf(stderr, L"werkzeug-grenzen: Job-Objekt nicht zugewiesen (%lu)\n", GetLastError());
    TerminateProcess(pi.hProcess, 126);
    return 126;
  }
  ResumeThread(pi.hThread);
  CloseHandle(pi.hThread);
  WaitForSingleObject(pi.hProcess, INFINITE);
  DWORD code = 1;
  GetExitCodeProcess(pi.hProcess, &code);
  // Abgestürzt oder nicht geladen (NTSTATUS wie 0xC0000142): sonst stünde nichts im Protokoll.
  if (code >= 0xC0000000UL) fwprintf(stderr, L"werkzeug-grenzen: %ls endete mit 0x%08lX\n", args[0], code);
  CloseHandle(pi.hProcess);
  DeleteProcThreadAttributeList(attr);
  FreeSid(sid);
  free(zeile);
  CloseHandle(job);
  return (int)code;
}

/* Dem AppContainer einen Ordner freigeben (vererbt auf alles darin). */
static DWORD erlaube(PSID sid, const wchar_t *pfad, DWORD rechte) {
  PACL alt = NULL, neu = NULL;
  PSECURITY_DESCRIPTOR sd = NULL;
  DWORD r = GetNamedSecurityInfoW(pfad, SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, NULL, NULL, &alt, NULL, &sd);
  if (r != ERROR_SUCCESS) return r;
  EXPLICIT_ACCESSW ea;
  ZeroMemory(&ea, sizeof ea);
  ea.grfAccessPermissions = rechte;
  ea.grfAccessMode = GRANT_ACCESS;
  ea.grfInheritance = SUB_CONTAINERS_AND_OBJECTS_INHERIT;
  ea.Trustee.TrusteeForm = TRUSTEE_IS_SID;
  ea.Trustee.TrusteeType = TRUSTEE_IS_WELL_KNOWN_GROUP;
  ea.Trustee.ptstrName = (LPWSTR)sid;
  r = SetEntriesInAclW(1, &ea, alt, &neu);
  if (r == ERROR_SUCCESS)
    r = SetNamedSecurityInfoW((LPWSTR)pfad, SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, NULL, NULL, neu, NULL);
  if (neu) LocalFree(neu);
  if (sd) LocalFree(sd);
  return r;
}

static int vorbereiten(int n, wchar_t **args) {
  if (n < 2) return 2;
  DWORD rechte;
  if (!wcscmp(args[0], L"lesen")) rechte = GENERIC_READ | GENERIC_EXECUTE;
  else if (!wcscmp(args[0], L"schreiben")) rechte = GENERIC_READ | GENERIC_WRITE | GENERIC_EXECUTE | DELETE;
  else return 2;
  PSID sid = container_sid();
  if (!sid) {
    fwprintf(stderr, L"werkzeug-grenzen: AppContainer nicht angelegt\n");
    return 126;
  }
  int fehler = 0;
  for (int i = 1; i < n; i++) {
    DWORD r = erlaube(sid, args[i], rechte);
    if (r != ERROR_SUCCESS) {
      fwprintf(stderr, L"werkzeug-grenzen: %ls nicht freigegeben (%lu)\n", args[i], r);
      fehler = 1;
    }
  }
  FreeSid(sid);
  return fehler;
}

/* Im AppContainer: lässt sich eine Verbindung zu dem Port auf 127.0.0.1 aufbauen, auf dem der Aufrufer lauscht? */
static int pruefe_netz(const wchar_t *port) {
  WSADATA w;
  if (WSAStartup(MAKEWORD(2, 2), &w)) {
    wprintf(L"netz:gesperrt\n");
    return 0;
  }
  SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  int offen = 0;
  if (s != INVALID_SOCKET) {
    struct sockaddr_in a;
    ZeroMemory(&a, sizeof a);
    a.sin_family = AF_INET;
    a.sin_port = htons((u_short)zahl(port));
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    offen = connect(s, (struct sockaddr *)&a, sizeof a) == 0;
    closesocket(s);
  }
  WSACleanup();
  wprintf(offen ? L"netz:offen\n" : L"netz:gesperrt\n");
  return 0;
}

/* Wie STAND_SKRIPT im Image: „uid gid speicher-kb rechenzeit-s dateigroesse netz“ – uid und gid gibt es nicht („-“). */
static int stand(wchar_t **args) {
  WSADATA w;
  if (WSAStartup(MAKEWORD(2, 2), &w)) return 1;
  SOCKET l = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  struct sockaddr_in a;
  ZeroMemory(&a, sizeof a);
  a.sin_family = AF_INET;
  a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  int laenge = sizeof a;
  if (l == INVALID_SOCKET || bind(l, (struct sockaddr *)&a, sizeof a) || listen(l, 4) ||
      getsockname(l, (struct sockaddr *)&a, &laenge))
    return 1;
  wchar_t port[16];
  swprintf(port, 16, L"%u", (unsigned)ntohs(a.sin_port));
  wchar_t selbst[MAX_PATH * 4];
  if (!GetModuleFileNameW(NULL, selbst, MAX_PATH * 4)) return 1;
  wprintf(L"- - %ls %ls unlimited ", *args[0] ? args[0] : L"unlimited", args[1]);
  fflush(stdout);
  wchar_t *kind[] = {selbst, L"--pruefen", port};
  int r = starte(3, kind, zahl(args[0]), zahl(args[1]));
  closesocket(l);
  WSACleanup();
  return r;
}

int wmain(int argc, wchar_t **argv) {
  if (argc >= 2 && !wcscmp(argv[1], L"--vorbereiten")) return vorbereiten(argc - 2, argv + 2);
  if (argc >= 3 && !wcscmp(argv[1], L"--pruefen")) return pruefe_netz(argv[2]);
  if (argc >= 5 && !wcscmp(argv[1], L"--stand")) return stand(argv + 2);
  if (argc < 5) {
    fwprintf(stderr, L"Aufruf: werkzeug-grenzen <speicher-kb|\"\"> <rechenzeit-s> <dateigroesse-bloecke> <programm> "
                     L"[argumente …]\n");
    return 2;
  }
  return starte(argc - 4, argv + 4, zahl(argv[1]), zahl(argv[2]));
}
