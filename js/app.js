(function () {
  "use strict";

  var FONTS = window.FONTS || [];
  var FONT_DIR = "fonts/";

  // ---------- state ----------
  var state = { enc: "Unicode", italic: false, size: 36, query: "" };

  // ---------- helpers ----------
  var $ = function (id) { return document.getElementById(id); };

  var grid = $("grid");
  var uniText = $("uniText");
  var ansiText = $("ansiText");

  function cssFamily(file) {
    return "BF_" + file.replace(/\.ttf$/i, "").replace(/[^A-Za-z0-9]/g, "_");
  }

  function fmtSize(bytes) {
    return bytes >= 1048576
      ? (bytes / 1048576).toFixed(1) + " MB"
      : Math.round(bytes / 1024) + " KB";
  }

  function toBn(n) {
    return String(n).replace(/\d/g, function (d) { return "০১২৩৪৫৬৭৮৯"[d]; });
  }

  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("show"); }, 1800);
  }

  // ---------- group by family ----------
  var families = {};
  FONTS.forEach(function (f) {
    (families[f.family] = families[f.family] || []).push(f);
  });
  var familyNames = Object.keys(families).sort(function (a, b) {
    return a.toLowerCase().localeCompare(b.toLowerCase());
  });

  function pick(fam) {
    var list = families[fam];
    var match = list.filter(function (f) {
      return f.enc === state.enc && f.italic === state.italic;
    })[0];
    if (match) return match;
    // নির্বাচিত স্টাইল না থাকলে একই এনকোডিংয়ের যেকোনো একটি
    return list.filter(function (f) { return f.enc === state.enc; })[0] || null;
  }

  // ---------- font loading (lazy) ----------
  var loaded = {};   // file -> Promise

  function loadFont(file) {
    if (loaded[file]) return loaded[file];
    var face = new FontFace(cssFamily(file), "url(" + FONT_DIR + encodeURI(file) + ")");
    loaded[file] = face.load().then(function (f) {
      document.fonts.add(f);
      return f;
    });
    return loaded[file];
  }

  var observer = "IntersectionObserver" in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            observer.unobserve(e.target);
            applyFont(e.target);
          }
        });
      }, { rootMargin: "300px" })
    : null;

  function applyFont(card) {
    var fam = card.dataset.family;
    var f = pick(fam);
    var prev = card.querySelector(".preview");
    if (!f) return;
    prev.classList.add("loading");
    loadFont(f.file).then(function () {
      prev.style.fontFamily = '"' + cssFamily(f.file) + '", sans-serif';
      prev.classList.remove("loading");
    }).catch(function () {
      prev.classList.remove("loading");
      prev.textContent = "ফন্ট লোড করা যায়নি। (ফাইলটি fonts/ ফোল্ডারে আছে কি না দেখুন)";
    });
  }

  // ---------- rendering ----------
  function currentText() {
    return state.enc === "Unicode" ? uniText.value : ansiText.value;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildCard(fam) {
    var card = el("article", "card");
    card.dataset.family = fam;

    var head = el("div", "card-head");
    head.appendChild(el("h2", null, fam));
    var tag = el("span", "tag");
    head.appendChild(tag);
    card.appendChild(head);

    var prev = el("div", "preview");
    prev.setAttribute("dir", "auto");
    card.appendChild(prev);

    var foot = el("div", "card-foot");
    var dl = el("a", "btn primary", "⬇ ডাউনলোড");
    dl.setAttribute("download", "");
    var cp = el("button", "btn", "CSS কপি");
    cp.type = "button";
    var sz = el("span", "size-label");
    foot.appendChild(dl);
    foot.appendChild(cp);
    foot.appendChild(sz);
    card.appendChild(foot);

    // সব ভ্যারিয়েন্টের ডাউনলোড
    var det = el("details", "more");
    det.appendChild(el("summary", null, "সব ভ্যারিয়েন্ট (" + toBn(families[fam].length) + "টি ফাইল)"));
    var ul = el("ul", "variants");
    families[fam]
      .slice()
      .sort(function (a, b) {
        return a.enc.localeCompare(b.enc) || (a.italic - b.italic);
      })
      .forEach(function (f) {
        var li = el("li");
        var a = el("a", null, f.enc + (f.italic ? " Italic" : " Regular"));
        a.href = FONT_DIR + encodeURI(f.file);
        a.setAttribute("download", f.file);
        li.appendChild(a);
        li.appendChild(el("small", null, fmtSize(f.size)));
        ul.appendChild(li);
      });
    det.appendChild(ul);
    card.appendChild(det);

    cp.addEventListener("click", function () {
      var f = pick(fam);
      if (!f) return;
      var css =
        "@font-face {\n" +
        '  font-family: "' + fam + " " + f.enc + (f.italic ? " Italic" : "") + '";\n' +
        '  src: url("fonts/' + f.file + '") format("truetype");\n' +
        "  font-display: swap;\n" +
        "}";
      copyText(css).then(function () { toast("CSS কপি হয়েছে"); });
    });

    refreshCard(card);
    return card;
  }

  // একটি কার্ডের লেবেল, লিংক ও টেক্সট হালনাগাদ
  function refreshCard(card) {
    var fam = card.dataset.family;
    var f = pick(fam);
    var tag = card.querySelector(".tag");
    var prev = card.querySelector(".preview");
    var dl = card.querySelector(".btn.primary");
    var sz = card.querySelector(".size-label");
    var cp = card.querySelector("button.btn");

    if (!f) {
      tag.textContent = state.enc + " নেই";
      prev.textContent = "এই এনকোডিংয়ে ফন্টটি পাওয়া যায়নি।";
      prev.style.fontFamily = "";
      dl.removeAttribute("href");
      dl.style.visibility = "hidden";
      cp.style.visibility = "hidden";
      sz.textContent = "";
      return;
    }

    dl.style.visibility = "";
    cp.style.visibility = "";
    tag.textContent = f.enc + (f.italic ? " · Italic" : " · Regular");
    prev.textContent = currentText();
    prev.style.fontSize = state.size + "px";
    dl.href = FONT_DIR + encodeURI(f.file);
    dl.setAttribute("download", f.file);
    sz.textContent = fmtSize(f.size);

    if (loaded[f.file]) {
      applyFont(card);
    } else {
      prev.style.fontFamily = "";
      if (observer) {
        card.dataset.pending = "1";
        observer.observe(card);
      } else {
        applyFont(card);
      }
    }
  }

  function render() {
    var q = state.query.trim().toLowerCase();
    var names = familyNames.filter(function (n) {
      return !q || n.toLowerCase().indexOf(q) !== -1;
    });

    grid.textContent = "";
    names.forEach(function (n) { grid.appendChild(buildCard(n)); });

    $("empty").hidden = names.length > 0;
    $("count").textContent = toBn(names.length) + "টি ফন্ট ফ্যামিলি";
  }

  function refreshAll() {
    var cards = grid.querySelectorAll(".card");
    for (var i = 0; i < cards.length; i++) refreshCard(cards[i]);
  }

  function updateTextFields() {
    var ansi = state.enc !== "Unicode";
    $("uniField").hidden = ansi;
    $("ansiField").hidden = !ansi;
    $("ansiNote").hidden = !ansi;
  }

  // ---------- clipboard ----------
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      resolve();
    });
  }

  // ---------- events ----------
  function setActive(container, attr, value) {
    var btns = container.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("on", btns[i].getAttribute(attr) === value);
    }
  }

  $("encSeg").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    state.enc = b.dataset.enc;
    setActive(this, "data-enc", state.enc);
    updateTextFields();
    refreshAll();
  });

  $("styleSeg").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    state.italic = b.dataset.style === "italic";
    setActive(this, "data-style", b.dataset.style);
    refreshAll();
  });

  $("size").addEventListener("input", function () {
    state.size = +this.value;
    $("sizeVal").textContent = state.size;
    var p = grid.querySelectorAll(".preview");
    for (var i = 0; i < p.length; i++) p[i].style.fontSize = state.size + "px";
  });

  function onText() {
    var p = grid.querySelectorAll(".preview");
    var t = currentText();
    for (var i = 0; i < p.length; i++) {
      // লোডিং বা এরর বার্তা থাকলে টেক্সট বদলাবে না
      if (!p[i].closest(".card").querySelector(".tag").textContent.match(/নেই$/)) {
        p[i].textContent = t;
      }
    }
  }
  uniText.addEventListener("input", onText);
  ansiText.addEventListener("input", onText);

  var searchTimer;
  $("search").addEventListener("input", function () {
    var v = this.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.query = v;
      render();
    }, 150);
  });

  // ---------- init ----------
  if (!FONTS.length) {
    $("count").textContent = "ফন্ট ডেটা পাওয়া যায়নি। tools/generate_fonts_data.py চালান।";
  } else {
    updateTextFields();
    render();
  }
})();
