(function () {
  var V = JSON.parse(document.getElementById('daten').textContent),
    L = JSON.parse(document.getElementById('texte').textContent);
  var $ = function (id) {
    return document.getElementById(id);
  };
  var raster = $('raster'),
    suche = $('suche'),
    zahl = $('zahl'),
    bereiche = $('bereiche'),
    stw = $('stichwoerter');
  var aktiv = L.alle,
    gewaehlt = [],
    dlg = null;
  function E(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function zeit(s) {
    return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  }
  function vz(a) {
    return String(a || '')
      .split('.')
      .map(function (x) {
        return parseInt(x, 10) || 0;
      });
  }
  function vcmp(a, b) {
    a = vz(a);
    b = vz(b);
    for (var i = 0; i < 3; i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0);
    }
    return 0;
  }
  function rel(v) {
    return 'https://github.com/motom001/dms/releases/tag/v' + v;
  }
  function chip(text, an, anz) {
    var c = document.createElement('button');
    c.type = 'button';
    c.className = 'chip';
    c.setAttribute('aria-pressed', an);
    c.innerHTML = E(text) + (anz != null ? '<span class="anz">' + E(anz) + '</span>' : '');
    c.dataset.wert = text;
    return c;
  }
  var NEU =
    L.version &&
    V.some(function (v) {
      return v.seit === L.version;
    })
      ? L.neu_bereich.replace('{v}', L.version)
      : null;
  [L.alle]
    .concat(NEU ? [NEU] : [])
    .concat(
      V.map(function (v) {
        return v.bereich;
      }).filter(function (b, i, a) {
        return a.indexOf(b) === i;
      }),
    )
    .forEach(function (b) {
      var c = chip(b, b === aktiv);
      if (b === NEU) c.classList.add('neu');
      c.onclick = function () {
        aktiv = b;
        zeige();
      };
      bereiche.appendChild(c);
    });
  var zaehl = {};
  V.forEach(function (v) {
    v.stichwoerter.forEach(function (s) {
      zaehl[s] = (zaehl[s] || 0) + 1;
    });
  });
  Object.keys(zaehl)
    .sort(function (a, b) {
      return zaehl[b] - zaehl[a] || a.localeCompare(b);
    })
    .forEach(function (s) {
      var c = chip(s, false, zaehl[s]);
      c.onclick = function () {
        schalte(s);
      };
      stw.appendChild(c);
    });
  function schalte(s) {
    var i = gewaehlt.indexOf(s);
    if (i < 0) gewaehlt.push(s);
    else gewaehlt.splice(i, 1);
    zeige();
  }
  function filter() {
    var q = suche.value.trim().toLowerCase(),
      ver = $('version').value.trim(),
      modus = document.querySelector('input[name=vmodus]:checked').value;
    return V.filter(function (v) {
      if (aktiv === NEU) {
        if (v.seit !== L.version) return false;
      } else if (aktiv !== L.alle && v.bereich !== aktiv) return false;
      if (
        gewaehlt.some(function (s) {
          return v.stichwoerter.indexOf(s) < 0;
        })
      )
        return false;
      if (/^\d+\.\d+/.test(ver)) {
        var c = vcmp(v.seit, ver);
        if (modus === 'hat' ? c > 0 : c <= 0) return false;
      }
      if (q) {
        var t = [
          v.titel,
          v.kurz,
          v.text,
          v.bereich,
          v.stichwoerter.join(' '),
          v.schritte
            .map(function (x) {
              return x[1];
            })
            .join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (
          q.split(/\s+/).some(function (w) {
            return t.indexOf(w) < 0;
          })
        )
          return false;
      }
      return true;
    });
  }
  function zeige() {
    [].forEach.call(bereiche.children, function (x) {
      x.setAttribute('aria-pressed', x.dataset.wert === aktiv);
    });
    [].forEach.call(stw.children, function (x) {
      x.setAttribute('aria-pressed', gewaehlt.indexOf(x.dataset.wert) >= 0);
    });
    $('gewaehlt').textContent = gewaehlt.join(', ');
    var ver = $('version').value.trim();
    $('v-gewaehlt').textContent = /^\d+\.\d+/.test(ver) ? ver : '';
    var t = filter();
    zahl.textContent = t.length === 1 ? '1 ' + L.ein : t.length + ' ' + L.mehr;
    $('zuruecksetzen').hidden = !(suche.value || gewaehlt.length || aktiv !== L.alle || ver);
    raster.innerHTML = t.length
      ? t
          .map(function (v) {
            return (
              '<article class="video"><button class="vorschau" type="button" data-id="' +
              E(v.id) +
              '" aria-label="' +
              E(v.titel) +
              ' ' +
              E(L.abspielen) +
              '"><img src="' +
              E(v.pfad + v.id) +
              '.jpg" alt="" loading="lazy"><span class="play"></span><span class="dauer">' +
              zeit(v.dauer) +
              '</span>' +
              (NEU && v.seit === L.version ? '<span class="neu-marke">' + E(L.neu) + '</span>' : '') +
              '</button><div class="text"><h2><a href="#' +
              E(v.id) +
              '">' +
              E(v.titel) +
              '</a></h2><p>' +
              E(v.kurz) +
              '</p><div class="marken">' +
              v.stichwoerter
                .map(function (m) {
                  return '<button type="button" data-stichwort="' + E(m) + '">' + E(m) + '</button>';
                })
                .join('') +
              '</div><p class="seit">' +
              E(L.seit) +
              ' <a href="' +
              E(rel(v.seit)) +
              '">' +
              E(v.seit) +
              '</a></p><a class="weiter" href="' +
              E(v.handbuch) +
              '">' +
              E(L.weiter) +
              '</a></div></article>'
            );
          })
          .join('')
      : '<p class="keins">' + E(L.keins) + '</p>';
  }
  raster.addEventListener('click', function (e) {
    var b = e.target.closest('.vorschau');
    if (b) {
      location.hash = b.dataset.id + '/play';
      return;
    }
    var s = e.target.closest('[data-stichwort]');
    if (s) {
      if (gewaehlt.indexOf(s.dataset.stichwort) < 0) gewaehlt.push(s.dataset.stichwort);
      $('stichwort-filter').open = true;
      zeige();
      $('stichwort-filter').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
  function detail(id, spielen) {
    var v = V.filter(function (x) {
      return x.id === id;
    })[0];
    if (!v) {
      $('detail').hidden = true;
      $('liste').hidden = false;
      return;
    }
    $('liste').hidden = true;
    $('detail').hidden = false;
    document.title = v.titel + ' · ' + L.title;
    $('detail-innen').innerHTML =
      '<a class="zurueck" href="#">' +
      E(L.zurueck) +
      '</a><div class="detail"><div><video id="film" controls playsinline preload="metadata" poster="' +
      E(v.pfad + v.id) +
      '.jpg" src="' +
      E(v.pfad + v.id) +
      '.mp4"></video></div><div><h1>' +
      E(v.titel) +
      '</h1><p class="lang">' +
      E(v.text) +
      '</p><p class="meta">' +
      zeit(v.dauer) +
      ' · ' +
      E(L.seit) +
      ' <a href="' +
      E(rel(v.seit)) +
      '" title="' +
      E(L.neu_in.replace('{v}', v.seit)) +
      '">' +
      E(v.seit) +
      '</a></p><div class="marken" style="margin-top:10px">' +
      v.stichwoerter
        .map(function (m) {
          return '<button type="button" data-stichwort="' + E(m) + '">' + E(m) + '</button>';
        })
        .join('') +
      '</div><h2>' +
      E(L.schritte) +
      '</h2><ol id="schritte">' +
      v.schritte
        .map(function (s, i) {
          return (
            '<li><button type="button" data-t="' +
            E(s[0]) +
            '"><span class="t">' +
            zeit(s[0]) +
            '</span><span>' +
            E(s[1]) +
            '</span></button></li>'
          );
        })
        .join('') +
      '</ol><a class="weiter" href="' +
      E(v.handbuch) +
      '">' +
      E(L.weiter) +
      '</a> <a class="laden" href="' +
      E(v.pfad + v.id) +
      '.mp4" download="ablago-' +
      E(v.id) +
      '.mp4">' +
      E(L.laden) +
      '</a><p class="melden">' +
      E(L.melden) +
      ' <a id="melden-issue" href="#">' +
      E(L.melden_issue) +
      '</a> · <a id="melden-mail" href="#">' +
      E(L.melden_mail) +
      '</a></p></div></div>';
    var f = $('film');
    // Die Meldelinks tragen Video, Stelle und Seite schon ein.
    function melden() {
      var stelle = zeit(f.currentTime || 0),
        url = 'https://cdn.ablago.app' + L.home + '#' + v.id,
        titel = L.betreff.replace('{titel}', v.titel);
      $('melden-issue').href =
        'https://github.com/motom001/dms/issues/new?template=fehler-im-video.yml' +
        '&title=' +
        encodeURIComponent(titel) +
        '&video=' +
        encodeURIComponent(v.titel + ' (' + v.id + ')') +
        '&stelle=' +
        encodeURIComponent(stelle) +
        '&seite=' +
        encodeURIComponent(url);
      $('melden-mail').href =
        // Fest im Code: Wohin Hinweise gehen, wenn jemand nicht über GitHub melden will.
        'mailto:videoissues@ablago.app?subject=' +
        encodeURIComponent(titel) +
        '&body=' +
        encodeURIComponent(L.mailtext.replace('{titel}', v.titel).replace('{zeit}', stelle).replace('{url}', url));
    }
    melden();
    f.addEventListener('pause', melden);
    $('melden-issue').addEventListener('mousedown', melden);
    $('melden-mail').addEventListener('mousedown', melden);
    $('schritte').onclick = function (e) {
      var b = e.target.closest('[data-t]');
      if (b) {
        f.currentTime = +b.dataset.t;
        f.play().catch(function () {});
      }
    };
    f.addEventListener('timeupdate', function () {
      var bs = $('schritte').querySelectorAll('button'),
        k = -1;
      bs.forEach(function (b, i) {
        if (+b.dataset.t <= f.currentTime + 0.1) k = i;
      });
      bs.forEach(function (b, i) {
        b.setAttribute('aria-current', i === k);
      });
    });
    $('detail-innen').querySelector('.marken').onclick = function (e) {
      var s = e.target.closest('[data-stichwort]');
      if (s) {
        gewaehlt = [s.dataset.stichwort];
        location.hash = '';
      }
    };
    window.scrollTo(0, 0);
    if (spielen) f.play().catch(function () {});
  }
  function route() {
    var h = location.hash.replace(/^#/, '');
    if (!h) {
      $('detail').hidden = true;
      $('liste').hidden = false;
      document.title = L.title;
      var f = $('film');
      if (f) f.pause();
      zeige();
      return;
    }
    var p = h.split('/');
    detail(p[0], p[1] === 'play');
  }
  window.addEventListener('hashchange', route);
  suche.addEventListener('input', zeige);
  $('version').addEventListener('input', zeige);
  document.querySelectorAll('input[name=vmodus]').forEach(function (r) {
    r.addEventListener('change', zeige);
  });
  $('zuruecksetzen').onclick = function () {
    suche.value = '';
    gewaehlt = [];
    aktiv = L.alle;
    $('version').value = '';
    zeige();
  };
  route();
})();
