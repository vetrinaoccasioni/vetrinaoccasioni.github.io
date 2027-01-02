// Annunci degli utenti registrati (Firebase Firestore, raccolta "annunci").
// - Pagina pubblica.html: chi è registrato può inviare il suo annuncio;
//   entra con stato "attesa" e viene pubblicato solo dopo l'approvazione del gestore.
// - Pagina account.html: elenco "I miei annunci" con lo stato di ciascuno.
// - Home: sezione "Ultimi annunci" con i soli annunci approvati.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, doc, getDoc, query, where, limit,
  getDocs, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const cfg = window.FIREBASE_CONFIG || {};
if (cfg.apiKey && cfg.apiKey !== "DA_INSERIRE") {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);

  function ordina(lista){return lista.sort(function(x,y){return (((y.creato||{}).seconds)||0)-(((x.creato||{}).seconds)||0);});}
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  // Nome visualizzato del venditore (per la chat): si ricava dalla parte
  // iniziale della sua email, senza mai mostrare l'indirizzo in pagina.
  function nomeVenditore(a) {
    const p = String((a && a.email) || "").split("@")[0].replace(/[._-]+/g, " ").trim();
    if (!p) return "Utente";
    return p.charAt(0).toUpperCase() + p.slice(1);
  }

  function fotoHtml(a) {
    // Tollera anche il caso (dati inseriti a mano) in cui "foto" non sia un
    // elenco ma una singola stringa: la si tratta come una sola foto.
    const foto = Array.isArray(a.foto) ? a.foto : (a.foto ? [a.foto] : []);
    if (!foto.length) return "";
    let h = '<img class="foto-annuncio" src="' + foto[0] + '" alt="Foto annuncio">';
    if (foto.length > 1) {
      h += '<div class="foto-mini">';
      foto.slice(1).forEach((s) => { h += '<img src="' + s + '" alt="Foto annuncio">'; });
      h += "</div>";
    }
    return h;
  }

  // --- Home: ultimi annunci approvati ---
  const ultimi = document.getElementById("ultimi-annunci");
  if (ultimi) {
    const PROVINCE = ["Agrigento", "Alessandria", "Ancona", "Aosta", "Arezzo", "Ascoli Piceno", "Asti", "Avellino", "Bari", "Barletta-Andria-Trani", "Belluno", "Benevento", "Bergamo", "Biella", "Bologna", "Bolzano", "Brescia", "Brindisi", "Cagliari", "Caltanissetta", "Campobasso", "Caserta", "Catania", "Catanzaro", "Chieti", "Como", "Cosenza", "Cremona", "Crotone", "Cuneo", "Enna", "Fermo", "Ferrara", "Firenze", "Foggia", "Forlì-Cesena", "Frosinone", "Genova", "Gorizia", "Grosseto", "Imperia", "Isernia", "La Spezia", "L'Aquila", "Latina", "Lecce", "Lecco", "Livorno", "Lodi", "Lucca", "Macerata", "Mantova", "Massa-Carrara", "Matera", "Messina", "Milano", "Modena", "Monza e della Brianza", "Napoli", "Novara", "Nuoro", "Oristano", "Padova", "Palermo", "Parma", "Pavia", "Perugia", "Pesaro e Urbino", "Pescara", "Piacenza", "Pisa", "Pistoia", "Pordenone", "Potenza", "Prato", "Ragusa", "Ravenna", "Reggio Calabria", "Reggio Emilia", "Rieti", "Rimini", "Roma", "Rovigo", "Salerno", "Sassari", "Savona", "Siena", "Siracusa", "Sondrio", "Sud Sardegna", "Taranto", "Teramo", "Terni", "Torino", "Trapani", "Trento", "Treviso", "Trieste", "Udine", "Varese", "Venezia", "Verbano-Cusio-Ossola", "Vercelli", "Verona", "Vibo Valentia", "Vicenza", "Viterbo"];
    let approvati = [];
    function prezzoNumO(a) {
      const t = String(a.prezzo || "").replace(/\./g, "").replace(",", ".");
      const m = t.match(/\d+(\.\d+)?/);
      return m ? parseFloat(m[0]) : null;
    }
    function normO(s2) { return String(s2 || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    function provinciaDiO(a) {
      if (a.provincia) return a.provincia;
      const z = normO(a.zona);
      for (const p of PROVINCE) { if (z && z.includes(normO(p))) return p; }
      return "";
    }
    function valO(id) { const e = document.getElementById(id); return e ? e.value : ""; }
    function nascondiUltimi() {
      ultimi.style.display = "none";
      const bar = document.getElementById("filtri-annunci");
      if (bar) bar.style.display = "none";
      const tit = ultimi.previousElementSibling;
      if (tit && tit.tagName === "H2") tit.style.display = "none";
    }
    function mostraUltimi() {
      const scelta = valO("filtro-categoria");
      const testo = normO(valO("filtro-testo")).trim();
      const prov = valO("filtro-provincia");
      const giorni = parseInt(valO("filtro-data") || "0", 10);
      const fascia = valO("filtro-prezzo");
      const ordinaSel = valO("filtro-ordina");
      const soloFoto = (document.getElementById("filtro-foto") || {}).checked;
      const attivi = scelta || testo || prov || giorni || fascia || soloFoto || (ordinaSel && ordinaSel !== "recenti");
      const adesso = Date.now() / 1000;
      let lista = approvati.filter((a) => {
        if (scelta && a.categoria !== scelta) return false;
        if (testo) {
          const blob = normO(a.titolo) + " " + normO(a.descrizione) + " " + normO(a.categoria) + " " + normO(a.zona);
          if (!testo.split(/\s+/).every((w) => blob.includes(w))) return false;
        }
        if (prov && provinciaDiO(a) !== prov) return false;
        if (giorni) { const c = ((a.creato || {}).seconds) || 0; if (!c || c < adesso - giorni * 86400) return false; }
        if (fascia) {
          const n = prezzoNumO(a);
          if (n === null) return false;
          const parti = fascia.split("-");
          const min = parseFloat(parti[0] || "0");
          const max = parti[1] ? parseFloat(parti[1]) : Infinity;
          if (n < min || (max !== Infinity && n >= max)) return false;
        }
        if (soloFoto && !(a.foto && a.foto.length)) return false;
        return true;
      });
      if (ordinaSel === "prezzo-su" || ordinaSel === "prezzo-giu") {
        const dir = ordinaSel === "prezzo-su" ? 1 : -1;
        lista = lista.slice().sort((x, y) => {
          const nx = prezzoNumO(x), ny = prezzoNumO(y);
          if (nx === null && ny === null) return 0;
          if (nx === null) return 1;
          if (ny === null) return -1;
          return (nx - ny) * dir;
        });
      }
      const cont = document.getElementById("filtri-conteggio");
      if (cont) cont.textContent = approvati.length ? (lista.length + (lista.length === 1 ? " annuncio trovato" : " annunci trovati")) : "";
      if (!lista.length) {
        ultimi.innerHTML = '<p style="text-align:center;color:#666">Nessun annuncio con questi filtri per ora: prova ad allargare la ricerca.</p>';
        return;
      }
      const daMostrare = attivi ? lista : lista.slice(0, 12);
      let html = '<div class="gann-grid">';
      daMostrare.forEach((a) => {
        html += '<a class="gann-card gann-link" href="annuncio.html?id=' + encodeURIComponent(a.id || "") + '">' + fotoHtml(a) + '<div class="gann-body"><h3>' + esc(a.titolo) + '</h3><p class="gann-prezzo"><strong>' + esc(a.prezzo) + '</strong> · ' +
          esc(a.zona) + '</p><p class="gann-cat">' + esc(a.categoria) + '</p></div></a>';
      });
      ultimi.innerHTML = html + "</div>";
    }
    // Evidenza e Ultimi annunci si disegnano in modo INDIPENDENTE: un errore
    // in una sezione non deve mai impedire il disegno dell'altra (prima
    // condividevano lo stesso try/catch e un errore in mostraUltimi faceva
    // sparire dal disegno anche l'evidenza, o viceversa).
    function disegnaEvidenza() {
      const ev = document.getElementById("in-evidenza");
      if (!ev) return;
      const conFoto = approvati.filter((a) => a.foto && a.foto.length).slice(0, 12);
      if (conFoto.length) {
        let eh = '<div class="evid-grid">';
        conFoto.forEach((a) => {
          const primaFoto = Array.isArray(a.foto) ? a.foto[0] : a.foto;
          eh += '<a class="evid-card evid-link" href="annuncio.html?id=' + encodeURIComponent(a.id || "") + '"><span class="evid-badge">⭐ IN EVIDENZA</span><img src="' + esc(primaFoto) + '" alt="">' +
            '<div class="evid-body"><h3>' + esc(a.titolo) + '</h3><p><strong>' + esc(a.prezzo) + '</strong> · ' +
            esc(a.zona) + '</p><p class="evid-cat">' + esc(a.categoria) + '</p></div></a>';
        });
        ev.innerHTML = eh + "</div>";
      } else {
        const sec = document.getElementById("sezione-evidenza");
        if (sec) sec.style.display = "none";
      }
    }
    (async () => {
      let snap = null;
      // Un tentativo in più: un errore momentaneo di rete/Firestore non deve
      // lasciare la home senza annunci.
      for (let tentativo = 0; tentativo < 2 && !snap; tentativo++) {
        try {
          const q = query(collection(db, "annunci"),
            where("stato", "==", "approvato"), limit(60));
          snap = await getDocs(q);
        } catch (e) {
          if (tentativo === 0) await new Promise((r) => setTimeout(r, 1500));
        }
      }
      if (!snap) { nascondiUltimi(); return; }
      snap.forEach((d) => { const a = d.data(); if (!a.sito || a.sito === "occasioni") approvati.push(Object.assign({ id: d.id }, a)); });
      ordina(approvati);
      if (!approvati.length) { nascondiUltimi(); return; }
      try { disegnaEvidenza(); } catch (e) { /* evidenza ko: gli ultimi annunci si disegnano lo stesso */ }
      try { mostraUltimi(); } catch (e) { /* ultimi ko: l'evidenza resta visibile */ }
    })();
    ["filtro-testo", "filtro-categoria", "filtro-provincia", "filtro-data", "filtro-prezzo", "filtro-ordina", "filtro-foto"].forEach((id) => {
      const e = document.getElementById(id);
      if (e) { e.addEventListener("change", mostraUltimi); e.addEventListener("input", mostraUltimi); }
    });
    const btnResetO = document.getElementById("filtri-reset");
    const btnCerca = document.getElementById("filtri-cerca");
    if (btnCerca) btnCerca.addEventListener("click", () => {
      mostraUltimi();
      const dest = document.getElementById("ultimi-annunci");
      if (dest) dest.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    if (btnResetO) btnResetO.addEventListener("click", () => {
      ["filtro-testo", "filtro-categoria", "filtro-provincia", "filtro-data", "filtro-prezzo"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = ""; });
      const fo = document.getElementById("filtro-foto"); if (fo) fo.checked = false;
      const or = document.getElementById("filtro-ordina"); if (or) or.value = "recenti";
      mostraUltimi();
    });
  }

  // --- Pagina categorie: annunci approvati dentro ogni categoria ---
  const contenitoriCat = document.querySelectorAll(".cat-annunci");
  if (contenitoriCat.length) {
    (async () => {
      try {
        const q = query(collection(db, "annunci"),
          where("stato", "==", "approvato"), limit(60));
        const snap = await getDocs(q);
        const approvatiCat = [];
        snap.forEach((d) => { const a = d.data(); if (!a.sito || a.sito === "occasioni") approvatiCat.push(Object.assign({ id: d.id }, a)); });
        ordina(approvatiCat);
        contenitoriCat.forEach((box) => {
          const cat = box.getAttribute("data-cat");
          const lista = approvatiCat.filter((a) => a.categoria === cat);
          if (!lista.length) {
            box.innerHTML = '<p class="cat-vuota">Nessun annuncio per ora in questa categoria</p>';
            return;
          }
          let html = '<div class="gann-grid">';
          lista.forEach((a) => {
            html += '<a class="gann-card gann-link" href="annuncio.html?id=' + encodeURIComponent(a.id || "") + '">' + fotoHtml(a) + '<div class="gann-body"><h3>' + esc(a.titolo) + '</h3><p class="gann-prezzo"><strong>' + esc(a.prezzo) + '</strong> · ' +
              esc(a.zona) + '</p><p class="gann-cat">' + esc(a.categoria) + '</p></div></a>';
          });
          box.innerHTML = html + "</div>";
        });
      } catch (e) {
        contenitoriCat.forEach((box) => {
          box.innerHTML = '<p class="cat-vuota">Nessun annuncio per ora in questa categoria</p>';
        });
      }
    })();
  }

  // --- Pagina annuncio: dettaglio del singolo annuncio (annuncio.html?id=...) ---
  const dettaglio = document.getElementById("dettaglio-annuncio");
  if (dettaglio) {
    const idAnnuncio = new URLSearchParams(location.search).get("id") || "";
    (async () => {
      try {
        if (!idAnnuncio) throw new Error("senza-id");
        const snap = await getDoc(doc(db, "annunci", idAnnuncio));
        if (!snap.exists()) throw new Error("non-trovato");
        const a = snap.data();
        if ((a.sito && a.sito !== "occasioni") || a.stato !== "approvato") throw new Error("non-disponibile");
        document.title = (a.titolo || "Annuncio") + " — Vetrina Occasioni";
        let html = "";
        if (a.foto && a.foto.length) {
          html += '<div class="dett-foto"><img id="dett-foto-grande" src="' + esc(a.foto[0]) + '" alt="Foto annuncio">';
          if (a.foto.length > 1) {
            html += '<div class="dett-mini">';
            a.foto.forEach((s) => { html += '<img src="' + esc(s) + '" alt="Foto annuncio" data-foto="' + esc(s) + '">'; });
            html += "</div>";
          }
          html += "</div>";
        }
        html += "<h1>" + esc(a.titolo) + "</h1>";
        if (a.prezzo) html += '<p class="dett-prezzo">' + esc(a.prezzo) + "</p>";
        const meta = [a.categoria, a.zona, a.provincia].filter(Boolean).map(esc).join(" · ");
        if (meta) html += '<p class="dett-meta">' + meta + "</p>";
        if (a.creato && a.creato.seconds) {
          html += '<p class="dett-meta">Pubblicato il ' +
            new Date(a.creato.seconds * 1000).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }) + "</p>";
        }
        // --- Compra subito con PayPal: SOLO per gli annunci di Gianluca
        // (venditore = uno dei suoi account). Per gli annunci di altri
        // venditori resta solo la chat, nessun pagamento verso terzi.
        // Spedizione Italia +5,00 € come voce a parte (regola VENDI
        // 02/01/2027), salvo annunci con spedizione già inclusa nel prezzo.
        const EMAIL_SUOI = ["gianlucabisesi01@gmail.com", "bisesigianluca2@gmail.com", "bisgia1976@gmail.com", "gianlucabisesi6@gmail.com", "contatti@vetrina2027.it"];
        const prezzoTxtC = String(a.prezzo || "");
        const prezzoMatchC = prezzoTxtC.replace(/\./g, "").replace(",", ".").match(/\d+(\.\d+)?/);
        const prezzoValC = prezzoMatchC ? parseFloat(prezzoMatchC[0]) : null;
        if (EMAIL_SUOI.indexOf(String(a.email || "").toLowerCase()) >= 0 && prezzoValC && prezzoValC > 0) {
          const fmtC = (n) => n.toFixed(2).replace(".", ",") + " €";
          const spedInclusaC = /spedizione inclusa/i.test(prezzoTxtC + " " + String(a.descrizione || ""));
          const spedC = spedInclusaC ? 0 : 5;
          const totaleC = prezzoValC + spedC;
          html += '<div class="dett-compra"><h2>🛒 Compra subito</h2>' +
            '<p class="riga"><span>Prezzo</span><span>' + fmtC(prezzoValC) + "</span></p>" +
            '<p class="riga"><span>Spedizione in Italia</span><span>' + (spedInclusaC ? "Inclusa" : fmtC(spedC)) + "</span></p>" +
            '<p class="riga totale"><span>Totale</span><span>' + fmtC(totaleC) + "</span></p>" +
            '<form action="https://www.paypal.com/cgi-bin/webscr" method="post" target="_blank">' +
            '<input type="hidden" name="cmd" value="_xclick">' +
            '<input type="hidden" name="business" value="Giuliame1975@libero.it">' +
            '<input type="hidden" name="item_name" value="' + esc(String(a.titolo || "Articolo").slice(0, 120)) + '">' +
            '<input type="hidden" name="amount" value="' + prezzoValC.toFixed(2) + '">' +
            (spedC ? '<input type="hidden" name="shipping" value="' + spedC.toFixed(2) + '">' : "") +
            '<input type="hidden" name="currency_code" value="EUR">' +
            '<input type="hidden" name="lc" value="IT">' +
            '<input type="hidden" name="no_shipping" value="2">' +
            '<input type="hidden" name="return" value="https://vetrinaoccasioni.site/">' +
            '<button type="submit" class="dett-compra-btn">💳 Compra subito con PayPal — ' + fmtC(totaleC) + "</button></form>" +
            '<p class="nota">Pagamento protetto dalla Garanzia Acquirenti PayPal. Preferisci il ritiro di persona in zona? Scrivici nella chat qui sotto per accordarci.</p></div>';
        }
        if (a.descrizione) html += '<h2>Descrizione</h2><p class="dett-descrizione">' + esc(a.descrizione) + "</p>";
        html += '<div class="dett-contatti"><h2>Ti interessa questo annuncio?</h2>' +
          "<p>I contatti passano dalla vetrina: se sei iscritto, usa la chat qui sotto per scrivere direttamente a chi ha pubblicato l'annuncio, senza esporre indirizzi e numeri in pubblico. Altrimenti scrivi su Messenger alla Pagina Facebook «Vetrina Occasioni» indicando il titolo di questo annuncio. Trattativa e scambio li gestite poi direttamente voi, in zona.</p>" +
          '<p><a class="pulsante" href="https://www.facebook.com/profile.php?id=61597862455380" target="_blank" rel="noopener">Vai alla Pagina Facebook «Vetrina Occasioni»</a></p></div>';
        html += '<div id="chat-vetrina"></div>';
        html += '<p class="dett-torna"><a href="categorie.html">&larr; Vedi gli altri annunci per categoria</a> · <a href="index.html">Torna alla home</a></p>';
        dettaglio.innerHTML = html;
        const grande = document.getElementById("dett-foto-grande");
        if (grande) dettaglio.querySelectorAll("[data-foto]").forEach((mini) => {
          mini.addEventListener("click", () => { grande.src = mini.getAttribute("data-foto"); });
        });
        // Chat interna (chat.js): passa i dati dell'annuncio senza email.
        window.__annuncioPronto = {
          annuncioId: snap.id,
          titolo: a.titolo || "",
          venditoreUid: a.uid || "",
          venditoreNome: nomeVenditore(a)
        };
        document.dispatchEvent(new CustomEvent("annuncio-pronto", { detail: window.__annuncioPronto }));
      } catch (e) {
        dettaglio.innerHTML = '<div class="segnaposto"><p><strong>Annuncio non disponibile.</strong></p>' +
          '<p>Questo annuncio potrebbe essere stato venduto, rimosso o non è ancora stato approvato. ' +
          '<a href="categorie.html">Guarda gli altri annunci</a>.</p></div>';
      }
    })();
  }

  // --- Account: i miei annunci ---
  const miei = document.getElementById("miei-annunci");
  if (miei) {
    onAuthStateChanged(auth, async (u) => {
      if (!u) { miei.innerHTML = ""; return; }
      try {
        const q = query(collection(db, "annunci"),
          where("uid", "==", u.uid));
        const snap = await getDocs(q);
        const mieiLista = [];
        snap.forEach((d) => { const a = d.data(); if (!a.sito || a.sito === "occasioni") mieiLista.push(Object.assign({ id: d.id }, a)); });
        ordina(mieiLista);
        if (!mieiLista.length) {
          miei.innerHTML = "<p>Non hai ancora inviato annunci. <a href=\"pubblica.html\">Pubblica il primo</a>.</p>";
          return;
        }
        let html = "<ul class='elenco'>";
        mieiLista.forEach((a) => {
          const stato = a.stato === "approvato" ? "Pubblicato"
            : a.stato === "attesa" ? "In attesa di approvazione" : a.stato;
          const titolo = a.stato === "approvato" && a.id
            ? '<a href="annuncio.html?id=' + encodeURIComponent(a.id) + '"><strong>' + esc(a.titolo) + "</strong></a>"
            : "<strong>" + esc(a.titolo) + "</strong>";
          html += "<li>" + titolo + " — " + esc(stato) + "</li>";
        });
        miei.innerHTML = html + "</ul>";
      } catch (e) {
        miei.innerHTML = "<p>Impossibile caricare i tuoi annunci al momento.</p>";
      }
    });
  }

  // --- Pubblica: modulo per gli utenti registrati ---
  const form = document.getElementById("form-annuncio");
  if (form) {
    const avviso = document.getElementById("avviso-login");
    const avvisoOriginale = avviso ? avviso.innerHTML : "";
    onAuthStateChanged(auth, (u) => {
      if (u && u.emailVerified) {
        form.style.display = "block";
        if (avviso) avviso.style.display = "none";
      } else if (u) {
        form.style.display = "block";
        if (avviso) {
          avviso.style.display = "block";
          avviso.innerHTML = "<strong>Email da verificare.</strong> Per pubblicare devi prima verificare il tuo indirizzo: apri l'email di verifica che ti abbiamo inviato e clicca il link, poi ricarica questa pagina. " +
            '<button type="button" id="btn-reinvia-verifica2" class="pulsante">Reinvia email di verifica</button> <a href="account.html" class="pulsante">Registrati</a>';
          const b = document.getElementById("btn-reinvia-verifica2");
          if (b) b.addEventListener("click", async () => {
            try {
              const { sendEmailVerification } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
              await sendEmailVerification(auth.currentUser);
              b.textContent = "Email inviata: controlla la casella";
            } catch (e) { b.textContent = "Invio non riuscito: riprova tra poco"; }
          });
        }
      } else {
        form.style.display = "block";
        if (avviso) { avviso.style.display = "none"; }
      }
    });

    // --- Foto dell'annuncio: massimo 5, compresse e salvate nell'annuncio ---
    const inputFoto = document.getElementById("an-foto");
    let fotoPronte = [];
    function comprimiFoto(file) {
      return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          const maxLato = 900;
          const scala = Math.min(1, maxLato / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scala);
          canvas.height = Math.round(img.height * scala);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          let dati = canvas.toDataURL("image/jpeg", 0.72);
          if (dati.length > 260000) dati = canvas.toDataURL("image/jpeg", 0.55);
          resolve(dati);
        };
        img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      });
    }
    if (inputFoto) {
      const anteprime = document.getElementById("an-anteprime");
      inputFoto.addEventListener("change", async () => {
        fotoPronte = [];
        if (anteprime) anteprime.innerHTML = "";
        const scelti = Array.from(inputFoto.files || []);
        for (const f of scelti.slice(0, 5)) {
          const d = await comprimiFoto(f);
          if (d) {
            fotoPronte.push(d);
            if (anteprime) {
              const im = document.createElement("img");
              im.src = d; im.alt = "Foto annuncio"; im.className = "anteprima-foto";
              anteprime.appendChild(im);
            }
          }
        }
        if (scelti.length > 5 && anteprime) {
          const p = document.createElement("p");
          p.className = "nota";
          p.textContent = "Hai scelto più di 5 foto: terrò le prime 5.";
          anteprime.appendChild(p);
        }
      });
    }
        function bannerRegistrazione() {
      if (document.getElementById("banner-registrazione")) return;
      const b = document.createElement("div");
      b.id = "banner-registrazione";
      b.setAttribute("role", "alert");
      b.style.cssText = "position:fixed;inset:0;background:rgba(6,20,40,.85);display:flex;align-items:center;justify-content:center;z-index:99999;padding:18px";
      b.innerHTML = "<div style=\"background:#fff;border:3px solid #c9a227;border-radius:18px;max-width:520px;width:100%;padding:30px 26px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.45)\">" +
        "<p style=\"font-size:1.45rem;font-weight:900;color:#b03a2e;margin:0 0 10px;line-height:1.3\">DEVI PRIMA REGISTRARTI PER PUBBLICARE GRATUITAMENTE</p>" +
        "<p style=\"font-size:1.05rem;font-weight:700;color:#20303f;margin:0 0 16px\">NON POSSIAMO ACCETTARE I SUOI CONTENUTI</p>" +
        "<p style=\"font-size:.95rem;color:#445;margin:0 0 18px\">La registrazione e gratuita e richiede un minuto. Ti portiamo subito alla pagina di registrazione...</p>" +
        "<a href=\"account.html\" style=\"display:inline-block;background:linear-gradient(180deg,#f5c542,#d9a41c);color:#20303f;border:2px solid #c9a227;border-radius:999px;padding:11px 30px;font-weight:900;font-size:1rem;text-decoration:none\">REGISTRATI ORA</a></div>";
      document.body.appendChild(b);
      setTimeout(() => { window.location.href = "account.html"; }, 4000);
    }
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const u = auth.currentUser;
      if (!u) { bannerRegistrazione(); return; }
      if (!u.emailVerified) { if (avviso) { avviso.style.display = "block"; avviso.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
      const msg = document.getElementById("annuncio-msg");
      try {
        await addDoc(collection(db, "annunci"), {
          titolo: document.getElementById("an-titolo").value.trim(),
          categoria: document.getElementById("an-categoria").value,
          descrizione: document.getElementById("an-descrizione").value.trim(),
          prezzo: document.getElementById("an-prezzo").value.trim(),
          zona: document.getElementById("an-zona").value.trim(),
          provincia: (document.getElementById("an-provincia") || {}).value || "",
          uid: u.uid,
          email: u.email,
          sito: "occasioni",
          stato: "attesa",
          foto: fotoPronte,
          creato: serverTimestamp()
        });
        form.reset();
        fotoPronte = [];
        const antOk = document.getElementById("an-anteprime");
        if (antOk) antOk.innerHTML = "";
        msg.textContent = "Annuncio inviato! Adesso analizzeremo il contenuto del suo annuncio e provvederemo alla pubblicazione se non viola le nostre regole.";
        msg.className = "auth-msg ok";
        msg.style.display = "block";
        const banner = document.createElement("div");
        banner.className = "banner-invio";
        banner.textContent = msg.textContent;
        document.body.appendChild(banner);
        setTimeout(() => banner.remove(), 5000);
      } catch (e) {
        msg.textContent = "Invio non riuscito: riprova tra poco.";
        msg.className = "auth-msg errore";
        msg.style.display = "block";
      }
    });
  }
}
