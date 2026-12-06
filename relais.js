/* MNS Planner · relais hors Google (Laurent, 06/12/2026).
   Google refuse parfois d'ouvrir le lien …/exec dans un navigateur connecté à un compte Google (bug de Google).
   Ces pages sont les mêmes que celles du script ; seul l'échange change : au lieu de google.script.run,
   elles appellent le même script par POST, sans aucun cookie (credentials: "omit"), donc toujours en visiteur anonyme.
   Ce fichier doit être chargé AVANT le script de la page. */
(function () {
  var EXEC = "https://script.google.com/macros/s/AKfycbwCLGMx-A9Tv6c_enaUpqKkR9ePeqrdmO_80cNftxoM_djOnWbLv3jHNt2GN9Zz2CFsfw/exec";
  var LECTURES = { contexte: 1, questionsArbitrage: 1, tableau: 1 };   // relues une fois en cas de panne réseau ; les envois, jamais (pas de doublon)

  function appel(fn, args, essai) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var minuteur = ctl ? setTimeout(function () { ctl.abort(); }, 45000) : null;
    return fetch(EXEC, {
      method: "POST", credentials: "omit", redirect: "follow", cache: "no-store",
      body: JSON.stringify({ fn: fn, args: args }), signal: ctl ? ctl.signal : undefined
    }).then(function (rep) {
      if (!rep.ok) throw new Error("HTTP " + rep.status);
      return rep.json();
    }).then(function (j) {
      if (minuteur) clearTimeout(minuteur);
      if (!j || j.ok !== true) throw new Error((j && j.message) || "Réponse illisible");
      return j.r;
    }, function (err) {
      if (minuteur) clearTimeout(minuteur);
      if (LECTURES[fn] && !essai && !(err && /Fonction inconnue|FERME/.test(err.message))) {
        return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return appel(fn, args, 1); });
      }
      throw err;
    });
  }

  function coureur(succes, echec) {
    var c = {
      withSuccessHandler: function (f) { return coureur(f, echec); },
      withFailureHandler: function (f) { return coureur(succes, f); },
      withUserObject: function () { return c; }
    };
    Object.keys({ contexte: 1, enregistrer: 1, enregistrerVoeux: 1, questionsArbitrage: 1, enregistrerArbitrage: 1, tableau: 1 })
      .forEach(function (fn) {
        c[fn] = function () {
          var args = Array.prototype.slice.call(arguments, 0, 1);
          appel(fn, args).then(function (r) { if (succes) succes(r); },
                               function (err) { if (echec) echec(err); });
        };
      });
    return c;
  }

  function lieu() {
    var q = new URLSearchParams(location.search), parameter = {}, parameters = {};
    q.forEach(function (v, k) { if (!(k in parameter)) parameter[k] = v; (parameters[k] = parameters[k] || []).push(v); });
    return { parameter: parameter, parameters: parameters, hash: location.hash.replace(/^#/, "") };
  }

  window.google = window.google || {};
  window.google.script = {
    run: coureur(null, null),
    url: { getLocation: function (cb) { setTimeout(function () { cb(lieu()); }, 0); } },
    host: { close: function () {}, setHeight: function () {}, setWidth: function () {} }
  };
})();
