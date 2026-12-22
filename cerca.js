// Ricerca immediata di Vetrina Occasioni: indice dei contenuti del sito.
(function () {
  var INDICE = [
    { t: "Categoria: Casa e arredamento", d: "Mobili, elettrodomestici e tutto per la casa", u: "categorie.html#casa", k: "casa arredamento mobili elettrodomestici divano" },
    { t: "Categoria: Elettronica e telefoni", d: "Telefoni, computer e tecnologia", u: "categorie.html#elettronica", k: "elettronica telefoni cellulari smartphone computer tv" },
    { t: "Categoria: Auto, moto e ricambi", d: "Auto, moto e ricambi", u: "categorie.html#auto", k: "auto moto macchine ricambi veicoli" },
    { t: "Categoria: Lavoro e servizi", d: "Offerte di lavoro e servizi locali", u: "categorie.html#lavoro", k: "lavoro servizi offerte impiego idraulico elettricista" },
    { t: "Categoria: Animali e accessori", d: "Animali e tutto per loro", u: "categorie.html#animali", k: "animali cani gatti cuccioli accessori" },
    { t: "Categoria: Varie e collezionismo", d: "Oggetti vari e da collezione", u: "categorie.html#varie", k: "varie collezionismo oggetti antichi" },
    { t: "Categoria: Immobili", d: "Case, affitti, locali e terreni", u: "categorie.html#immobili", k: "immobili case affitti locali terreni appartamenti" },
    { t: "Categoria: Abbigliamento e accessori", d: "Vestiti, scarpe, borse e accessori", u: "categorie.html#abbigliamento", k: "abbigliamento vestiti scarpe borse accessori moda" },
    { t: "Categoria: Sport e tempo libero", d: "Attrezzatura sportiva, bici, mare e hobby", u: "categorie.html#sport", k: "sport biciclette palestra mare campeggio hobby tempo libero" },
    { t: "Categoria: Bambini e giochi", d: "Giochi, passeggini e articoli per bambini", u: "categorie.html#bambini", k: "bambini giochi giocattoli passeggini infanzia" },
    { t: "Categoria: Strumenti e fai da te", d: "Utensili, attrezzi e bricolage", u: "categorie.html#faidate", k: "strumenti attrezzi utensili bricolage fai da te trapano" },
    { t: "Categoria: Giardino e agricoltura", d: "Piante, semi, attrezzi da giardino e per la campagna", u: "categorie.html#giardino", k: "giardino piante attrezzi agricoltura campagna semi" },
    { t: "Categoria: Nautica e pesca", d: "Barche, gommoni, motori marini e attrezzatura da pesca", u: "categorie.html#nautica", k: "nautica barche gommoni pesca motori marini mare" },
    { t: "Categoria: Prodotti tipici e alimentari", d: "Olio, vino, conserve, dolci e prodotti della terra", u: "categorie.html#prodotti", k: "prodotti tipici alimentari olio vino conserve dolci miele" },
    { t: "Categoria: Musica, libri e film", d: "Strumenti musicali, libri, dischi, CD e DVD", u: "categorie.html#musica", k: "musica strumenti musicali libri dischi vinili film chitarra" },
    { t: "Categoria: Bellezza e cura della persona", d: "Prodotti e articoli per bellezza e benessere", u: "categorie.html#bellezza", k: "bellezza profumi cosmetici cura persona benessere" },
    { t: "Categoria: Corsi, lezioni e ripetizioni", d: "Lezioni private, corsi e ripetizioni scolastiche", u: "categorie.html#corsi", k: "corsi lezioni ripetizioni scuola lingue formazione" },
    { t: "Categoria: Eventi e cerimonie", d: "Attrezzature e servizi per feste, matrimoni e cerimonie", u: "categorie.html#eventi", k: "eventi cerimonie matrimoni feste noleggio attrezzature" },
    { t: "Tutte le categorie", d: "Le diciotto categorie degli annunci", u: "categorie.html", k: "categorie elenco sezioni" },
    { t: "Pubblica un annuncio", d: "Pubblica gratis, da solo se sei registrato", u: "pubblica.html", k: "pubblica annuncio vendi inserisci gratis modulo" },
    { t: "Il mio account", d: "Accedi o registrati gratis", u: "account.html", k: "account accedi registrati login iscrizione miei annunci" },
    { t: "Chi siamo", d: "Chi gestisce Vetrina Occasioni", u: "chi-siamo.html", k: "chi siamo gestore gianluca bisesi informazioni" },
    { t: "Ultimi annunci", d: "Gli annunci approvati più recenti", u: "index.html#ultimi-annunci", k: "ultimi annunci novita recenti vetrina" },
    { t: "Privacy e cookie", d: "Come trattiamo i tuoi dati", u: "privacy.html", k: "privacy cookie dati personali" }
  ];
  var input = document.getElementById("cerca-input");
  var box = document.getElementById("cerca-risultati");
  var form = document.getElementById("cerca-form");
  if (!input || !box || !form) return;
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function cerca() {
    var q = norm(input.value.trim());
    box.innerHTML = "";
    if (q.length < 2) { box.style.display = "none"; return; }
    var parole = q.split(/\s+/);
    var trovati = INDICE.filter(function (v) {
      var testo = norm(v.t + " " + v.d + " " + v.k);
      return parole.every(function (p) { return testo.indexOf(p) !== -1; });
    }).slice(0, 6);
    if (!trovati.length) {
      box.innerHTML = '<span class="cerca-nessuno">Nessun risultato: prova con un\'altra parola.</span>';
    } else {
      trovati.forEach(function (v) {
        var a = document.createElement("a");
        a.href = v.u;
        a.innerHTML = "<strong>" + v.t + "</strong><small>" + v.d + "</small>";
        box.appendChild(a);
      });
    }
    box.style.display = "block";
  }
  input.addEventListener("input", cerca);
  input.addEventListener("focus", cerca);
  document.addEventListener("click", function (e) { if (!form.contains(e.target)) box.style.display = "none"; });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var primo = box.querySelector("a");
    if (primo) window.location.href = primo.getAttribute("href");
  });
})();
