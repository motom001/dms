/*
 * ohne-netz (#1448): startet ein Dokumentwerkzeug ohne Netzzugang.
 *
 *   ohne-netz <programm> [argumente …]   Filter setzen, dann das Programm an seine Stelle (execv, gleiche PID)
 *   ohne-netz --pruefen                  nur nachsehen, ob dieser Prozess Netz-Sockets öffnen kann (für den Stand)
 *
 * Mechanismus: ein seccomp-Filter (no_new_privs + SECCOMP_SET_MODE_FILTER). Das darf jeder Prozess für sich selbst,
 * ohne Rechte und ohne zusätzliche Docker-Einstellung; der Standard-Filter von Docker erlaubt es. Netz-Namensräume
 * (unshare --net) bräuchten CAP_SYS_ADMIN, Landlock fehlt auf vielen NAS-Kerneln.
 *
 * Der Filter vererbt sich auf alle Kindprozesse und lässt sich nicht wieder entfernen:
 *  - socket() nur für AF_UNIX (lokale Sockets, z. B. fontconfig); jede andere Familie (IPv4, IPv6, Netlink,
 *    Paket-Sockets …) scheitert mit EACCES.
 *  - io_uring_setup() scheitert mit ENOSYS (io_uring kann Sockets ohne socket() anlegen); Programme fallen dann
 *    auf gewöhnliche Aufrufe zurück.
 *  - Falsche Architektur (z. B. 32-Bit-Aufrufe auf amd64) und x32-Aufrufe beenden den Prozess: Dort hätten die
 *    Aufrufe andere Nummern, der Filter griffe nicht.
 * Ohne Netz-Socket gibt es kein connect(), sendto() usw. ins Netz; geerbte Sockets gibt es nicht (der Werkzeugdienst
 * startet die Programme mit stdin/stdout/stderr als Pipes).
 *
 * Lässt sich der Filter nicht setzen, startet das Programm nicht (Code 126) – lieber kein Ergebnis als eins mit Netz.
 * Gebaut im Dockerfile (statisch, amd64 und arm64), Teil von werkzeug-grenzen.
 */
#include <errno.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <unistd.h>

#if defined(__x86_64__)
#define ARCH AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define ARCH AUDIT_ARCH_AARCH64
#else
#error "ohne-netz: nur amd64 und arm64"
#endif

#ifndef __NR_io_uring_setup
#define __NR_io_uring_setup 425
#endif

#define FEHLER(e) (SECCOMP_RET_ERRNO | ((e) & SECCOMP_RET_DATA))

static int setze_filter(void) {
  struct sock_filter f[] = {
    /* Architektur prüfen. */
    BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, arch)),
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, ARCH, 1, 0),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
    BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
#if defined(__x86_64__)
    /* x32-Aufrufe (Bit 30) haben eigene Nummern. */
    BPF_JUMP(BPF_JMP | BPF_JGE | BPF_K, 0x40000000, 0, 1),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
#endif
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_io_uring_setup, 0, 1),
    BPF_STMT(BPF_RET | BPF_K, FEHLER(ENOSYS)),
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_socket, 0, 4),
    /* socket(familie, …): erstes Argument, untere 32 Bit. */
    BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, args[0])),
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, AF_UNIX, 0, 1),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
    BPF_STMT(BPF_RET | BPF_K, FEHLER(EACCES)),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
  };
  struct sock_fprog p = {.len = (unsigned short)(sizeof(f) / sizeof(f[0])), .filter = f};
  if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) != 0) return -1;
  return prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &p, 0, 0);
}

/* Kann dieser Prozess einen IPv4- bzw. IPv6-Socket öffnen? „netz:gesperrt“ oder „netz:offen“. */
static int pruefen(void) {
  int s4 = socket(AF_INET, SOCK_STREAM, 0);
  int e4 = errno;
  int s6 = socket(AF_INET6, SOCK_DGRAM, 0);
  int u = socket(AF_UNIX, SOCK_STREAM, 0);
  int gesperrt = s4 < 0 && e4 == EACCES && s6 < 0;
  printf("netz:%s unix:%s\n", gesperrt ? "gesperrt" : "offen", u >= 0 ? "ja" : "nein");
  return gesperrt ? 0 : 1;
}

int main(int argc, char **argv) {
  if (argc == 2 && strcmp(argv[1], "--pruefen") == 0) return pruefen();
  if (argc < 2) {
    fprintf(stderr, "ohne-netz: Aufruf: ohne-netz <programm> [argumente …]\n");
    return 2;
  }
  if (setze_filter() != 0) {
    fprintf(stderr, "ohne-netz: Netzsperre ließ sich nicht setzen (%s) – das Werkzeug startet nicht.\n", strerror(errno));
    return 126;
  }
  execv(argv[1], argv + 1);
  fprintf(stderr, "ohne-netz: %s: %s\n", argv[1], strerror(errno));
  return errno == ENOENT ? 127 : 126;
}
