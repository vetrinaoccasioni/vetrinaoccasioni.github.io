// Annunci degli utenti registrati (Firebase Firestore, raccolta "annunci").
// - Pagina pubblica.html: chi è registrato può inviare il suo annuncio;
//   entra con stato "attesa" e viene pubblicato solo dopo l'approvazione del gestore.
// - Pagina account.html: elenco "I miei annunci" con lo stato di ciascuno.
// - Home: sezione "Ultimi annunci" con i soli annunci approvati.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, query, where, limit,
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

  function fotoHtml(a) {
    if (!a.foto || !a.foto.length) return "";
    let h = '<img class="foto-annuncio" src="' + a.foto[0] + '" alt="Foto annuncio">';
    if (a.foto.length > 1) {
      h += '<div class="foto-mini">';
      a.foto.slice(1).forEach((s) => { h += '<img src="' + s + '" alt="Foto annuncio">'; });
      h += "</div>";
    }
    return h;
  }

  // --- Home: ultimi annunci approvati ---
  const ultimi = document.getElementById("ultimi-annunci");
  if (ultimi) {
    (async () => {
      try {
        const q = query(collection(db, "annunci"),
          where("stato", "==", "approvato"), limit(60));
        const snap = await getDocs(q);
        const approvati = [];
        snap.forEach((d) => { const a = d.data(); if (!a.sito || a.sito === "occasioni") approvati.push(a); });
        ordina(approvati);
        if (!approvati.length) {
          // Nessun annuncio: nascondi la sezione (titolo e contenitore),
          // niente riquadro vuoto. Ricompare da sola al primo annuncio.
          ultimi.style.display = "none";
          const tit = ultimi.previousElementSibling;
          if (tit && tit.tagName === "H2") tit.style.display = "none";
          return;
        }
        let html = '<div class="gann-grid">';
        approvati.slice(0, 12).forEach((a) => {
          html += '<div class="gann-card">' + fotoHtml(a) + '<div class="gann-body"><h3>' + esc(a.titolo) + '</h3><p class="gann-prezzo"><strong>' + esc(a.prezzo) + '</strong> · ' +
            esc(a.zona) + '</p><p class="gann-cat">' + esc(a.categoria) + '</p></div></div>';
        });
        ultimi.innerHTML = html + "</div>";
        const ev = document.getElementById("in-evidenza");
        if (ev) {
          const conFoto = approvati.filter((a) => a.foto && a.foto.length).slice(0, 4);
          if (conFoto.length) {
            let eh = '<div class="evid-grid">';
            conFoto.forEach((a) => {
              eh += '<div class="evid-card"><span class="evid-badge">⭐ IN EVIDENZA</span><img src="' + esc(a.foto[0]) + '" alt="">' +
                '<div class="evid-body"><h3>' + esc(a.titolo) + '</h3><p><strong>' + esc(a.prezzo) + '</strong> · ' +
                esc(a.zona) + '</p><p class="evid-cat">' + esc(a.categoria) + '</p></div></div>';
            });
            ev.innerHTML = eh + "</div>";
          } else {
            const sec = document.getElementById("sezione-evidenza");
            if (sec) sec.style.display = "none";
          }
        }
      } catch (e) {
        ultimi.style.display = "none";
        const tit2 = ultimi.previousElementSibling;
        if (tit2 && tit2.tagName === "H2") tit2.style.display = "none";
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
        snap.forEach((d) => { const a = d.data(); if (!a.sito || a.sito === "occasioni") mieiLista.push(a); });
        ordina(mieiLista);
        if (!mieiLista.length) {
          miei.innerHTML = "<p>Non hai ancora inviato annunci. <a href=\"pubblica.html\">Pubblica il primo</a>.</p>";
          return;
        }
        let html = "<ul class='elenco'>";
        mieiLista.forEach((a) => {
          const stato = a.stato === "approvato" ? "Pubblicato"
            : a.stato === "attesa" ? "In attesa di approvazione" : a.stato;
          html += "<li><strong>" + esc(a.titolo) + "</strong> — " + esc(stato) + "</li>";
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
        form.style.display = "none";
        if (avviso) {
          avviso.style.display = "block";
          avviso.innerHTML = "<strong>Email da verificare.</strong> Per pubblicare devi prima verificare il tuo indirizzo: apri l'email di verifica che ti abbiamo inviato e clicca il link, poi ricarica questa pagina. " +
            '<button type="button" id="btn-reinvia-verifica2" class="pulsante">Reinvia email di verifica</button>';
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
        form.style.display = "none";
        if (avviso) { avviso.style.display = "block"; avviso.innerHTML = avvisoOriginale; }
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
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const u = auth.currentUser;
      if (!u || !u.emailVerified) return;
      const msg = document.getElementById("annuncio-msg");
      try {
        await addDoc(collection(db, "annunci"), {
          titolo: document.getElementById("an-titolo").value.trim(),
          categoria: document.getElementById("an-categoria").value,
          descrizione: document.getElementById("an-descrizione").value.trim(),
          prezzo: document.getElementById("an-prezzo").value.trim(),
          zona: document.getElementById("an-zona").value.trim(),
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
