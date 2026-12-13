/* Low Water: the answer area for every question kind  (LW.ui.answer)        Owner: UI worker
 * ------------------------------------------------------------------------------------------------
 *   var a = LW.ui.answer(el, nq)     nq is what LW.battle.nextQuestion returned ({ question, view })
 *     a.response()   what LW.battle.submitAnswer wants for this kind, or null when nothing is chosen
 *     a.key(event)   number keys pick options; returns true if it used the key
 *     a.focus()      put focus on the first control        a.lock()   freeze it after an answer
 *     a.note(text)   the line under the box ("Type a number, like 2.5 or 6.0 x 10^23")
 *   LW.ui.answerKey(question, result) -> HTML   the right answer, shown with the explanation after a miss
 *   LW.ui.schemeHtml(question, points, pickable) -> HTML   a short question's mark scheme as a tick list
 * Classes: .lw-opts > label.lw-opt (input + .lw-opt-no + .lw-opt-text), .lw-num, .lw-short,
 * ol.lw-order > li.lw-order-row, .lw-match (.lw-match-left button, .lw-match-right button).
 */
(function () {
  "use strict";
  var LW = window.LW, UI = LW.ui;

  function options(el, items, order, legend) {
    el.innerHTML = '<fieldset class="lw-opts"><legend class="lw-sr">' + UI.esc(legend) + "</legend>" + order.map(function (orig, n) {
      return '<label class="lw-opt"><input type="radio" name="lw-opt" value="' + orig + '"><span class="lw-opt-no" aria-hidden="true">' + (n + 1) +
        '</span><span class="lw-opt-text">' + items[orig] + "</span></label>";
    }).join("") + "</fieldset>";
    var inputs = Array.prototype.slice.call(el.querySelectorAll("input"));
    return {
      response: function () { var c = el.querySelector("input:checked"); return c ? +c.value : null; },
      key: function (ev) {
        var n = +ev.key;
        if (!(n >= 1 && n <= inputs.length) || /^(TEXTAREA)$/.test(ev.target.tagName)) return false;
        inputs[n - 1].checked = true; inputs[n - 1].focus(); return true;
      },
      focus: function () { if (inputs[0]) inputs[0].focus(); },
      lock: function () { inputs.forEach(function (i) { i.disabled = true; }); }
    };
  }

  function numeric(el, q, view) {
    el.innerHTML = '<div class="lw-num"><label class="lw-sr" for="lw-num-in">Your answer' + (view.unit ? " in " + UI.esc(view.unit) : "") + '</label>' +
      '<div class="lw-num-line"><input id="lw-num-in" type="text" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40">' +
      (view.unit ? '<span class="lw-num-unit">' + UI.esc(view.unit) + "</span>" : '<span class="lw-num-unit lw-num-unit--ask">write the unit too</span>') + "</div>" +
      '<div class="lw-num-keys"><button type="button" class="lw-key" data-ins=" × 10^">× 10^</button><button type="button" class="lw-key" data-ins="−">−</button></div></div>';
    var input = el.querySelector("input");
    el.addEventListener("click", function (ev) {
      var k = ev.target.closest(".lw-key"); if (!k || input.disabled) return;
      var ins = k.getAttribute("data-ins"), a = input.selectionStart == null ? input.value.length : input.selectionStart;
      input.value = input.value.slice(0, a) + ins + input.value.slice(input.selectionEnd == null ? a : input.selectionEnd);
      input.focus(); try { input.setSelectionRange(a + ins.length, a + ins.length); } catch (e) {}
    });
    return {
      response: function () { return input.value; },
      key: function () { return false; },
      focus: function () { input.focus(); },
      lock: function () { input.disabled = true; Array.prototype.forEach.call(el.querySelectorAll(".lw-key"), function (b) { b.disabled = true; }); }
    };
  }

  function short(el, q, view) {
    var marks = view.marks || q.marks || 1;
    el.innerHTML = '<div class="lw-short"><label for="lw-short-in">Your answer <span class="lw-marks">' + UI.plural(marks, "mark") + "</span></label>" +
      '<textarea id="lw-short-in" rows="3" maxlength="400" spellcheck="true"></textarea>' +
      '<p class="lw-hint">Write it as you would on the paper. Enter confirms, Shift and Enter starts a new line.</p></div>';
    var ta = el.querySelector("textarea");
    return {
      response: function () { return ta.value; },
      key: function () { return false; },
      focus: function () { ta.focus(); },
      lock: function () { ta.disabled = true; }
    };
  }

  function order(el, q, view) {
    var arr = view.order.slice();
    function draw(focusAt, which) {
      el.innerHTML = '<ol class="lw-order">' + arr.map(function (orig, n) {
        return '<li class="lw-order-row" tabindex="0" data-n="' + n + '"><span class="lw-order-no" aria-hidden="true">' + (n + 1) + '</span><span class="lw-order-text">' + q.items[orig] + "</span>" +
          '<span class="lw-order-btns"><button type="button" class="lw-sq" data-move="-1" data-n="' + n + '" aria-label="Move up"' + (n === 0 ? " disabled" : "") + ">" + UI.icon("back", 18) + "</button>" +
          '<button type="button" class="lw-sq" data-move="1" data-n="' + n + '" aria-label="Move down"' + (n === arr.length - 1 ? " disabled" : "") + ">" + UI.icon("next", 18) + "</button></span></li>";
      }).join("") + '</ol><p class="lw-hint">Use the arrows on each row. On a keyboard: Alt and Up or Down moves the row you are on.</p>';
      if (focusAt != null) {
        var row = el.querySelectorAll(".lw-order-row")[focusAt];
        var b = which ? row.querySelector('[data-move="' + which + '"]:not([disabled])') : null;
        (b || row).focus();
      }
    }
    function move(n, by, viaKey) {
      var m = n + by;
      if (locked || m < 0 || m >= arr.length) return;
      var x = arr[n]; arr[n] = arr[m]; arr[m] = x;
      draw(m, viaKey ? 0 : by);
      var tmp = document.createElement("div"); tmp.innerHTML = q.items[arr[m]];
      UI.say("Step " + (m + 1) + " of " + arr.length + ": " + tmp.textContent);
    }
    var locked = false;
    el.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-move]"); if (b) move(+b.getAttribute("data-n"), +b.getAttribute("data-move"));
    });
    el.addEventListener("keydown", function (ev) {
      var row = ev.target.closest(".lw-order-row");
      if (!row || !ev.altKey || (ev.key !== "ArrowUp" && ev.key !== "ArrowDown")) return;
      ev.preventDefault(); move(+row.getAttribute("data-n"), ev.key === "ArrowUp" ? -1 : 1, true);
    });
    draw();
    return {
      response: function () { return arr.slice(); },
      key: function () { return false; },
      focus: function () { var r = el.querySelector(".lw-order-row"); if (r) r.focus(); },
      lock: function () { locked = true; Array.prototype.forEach.call(el.querySelectorAll("button"), function (b) { b.disabled = true; }); }
    };
  }

  function match(el, q, view) {
    var n = q.pairs.length, chosen = [], active = 0, locked = false;
    for (var i = 0; i < n; i++) chosen.push(null);
    function draw(focusSel) {
      var left = q.pairs.map(function (p, i) {
        var has = chosen[i] != null;
        return '<li><button type="button" class="lw-match-item lw-match-left' + (i === active ? " is-active" : "") + (has ? " is-paired" : "") + '" data-left="' + i + '" aria-pressed="' + (i === active) + '">' +
          '<span class="lw-match-tag" aria-hidden="true">' + (i + 1) + '</span><span class="lw-match-text">' + p[0] + "</span>" +
          '<span class="lw-match-got">' + (has ? "goes with: " + q.pairs[chosen[i]][1] : "no partner yet") + "</span></button></li>";
      }).join("");
      var right = view.rightOrder.map(function (orig) {
        var at = chosen.indexOf(orig);
        return '<li><button type="button" class="lw-match-item lw-match-right' + (at >= 0 ? " is-paired" : "") + '" data-right="' + orig + '">' +
          '<span class="lw-match-tag" aria-hidden="true">' + (at >= 0 ? at + 1 : "") + '</span><span class="lw-match-text">' + q.pairs[orig][1] + "</span></button></li>";
      }).join("");
      el.innerHTML = '<div class="lw-match"><ul class="lw-match-col" aria-label="Items">' + left + '</ul><ul class="lw-match-col" aria-label="Partners">' + right + "</ul></div>" +
        '<p class="lw-hint">Pick an item on the first list, then its partner on the second. Picking a used partner moves it.</p>';
      if (focusSel) { var f = el.querySelector(focusSel); if (f) f.focus(); }
    }
    el.addEventListener("click", function (ev) {
      if (locked) return;
      var l = ev.target.closest("[data-left]"), r = ev.target.closest("[data-right]");
      if (l) { active = +l.getAttribute("data-left"); draw('[data-right]'); return; }
      if (r) {
        var orig = +r.getAttribute("data-right"), was = chosen.indexOf(orig);
        if (was >= 0) chosen[was] = null;
        chosen[active] = orig;
        var next = -1;
        for (var k = 1; k <= n; k++) { var c = (active + k) % n; if (chosen[c] == null) { next = c; break; } }
        if (next >= 0) { active = next; draw('[data-left="' + next + '"]'); }
        else draw('[data-right="' + orig + '"]');
        UI.say("Paired with item " + (chosen.indexOf(orig) + 1) + ".");
        if (ready() && api.onReady) api.onReady();
      }
    });
    function ready() { return chosen.every(function (c) { return c != null; }); }
    draw();
    var api = {
      response: function () { return ready() ? chosen.slice() : null; },
      ready: ready,
      key: function () { return false; },
      focus: function () { var b = el.querySelector(".lw-match-left"); if (b) b.focus(); },
      lock: function () { locked = true; Array.prototype.forEach.call(el.querySelectorAll("button"), function (b) { b.disabled = true; }); }
    };
    return api;
  }

  UI.answer = function (el, nq) {
    var q = nq.question, v = nq.view || {}, a;
    if (q.kind === "mcq") a = options(el, q.options, v.order, "Choose one answer");
    else if (q.kind === "setstraight") a = options(el, q.options, v.order, "What is wrong with the sentence");
    else if (q.kind === "spot") a = options(el, q.lines, v.order, "Which line is wrong");
    else if (q.kind === "numeric") a = numeric(el, q, v);
    else if (q.kind === "short") a = short(el, q, v);
    else if (q.kind === "order") a = order(el, q, v);
    else if (q.kind === "match") a = match(el, q, v);
    else { el.innerHTML = "<p>This kind of question cannot be shown yet.</p>"; a = { response: function () { return null; }, key: function () { return false; }, focus: function () {}, lock: function () {} }; }
    var note = document.createElement("p"); note.className = "lw-answer-note"; note.setAttribute("role", "status"); el.appendChild(note);
    a.note = function (text) { var nn = el.querySelector(".lw-answer-note"); if (!nn) { el.appendChild(note); nn = note; } nn.textContent = text || ""; };
    return a;
  };

  UI.schemeHtml = function (q, points, pickable) {
    return '<ul class="lw-scheme">' + q.scheme.map(function (line, i) {
      var got = points && points[i] && points[i].got;
      if (pickable) {
        return '<li><label class="lw-tickline"><input type="checkbox" value="' + i + '"' + (got ? " checked disabled" : "") + '><span class="lw-tickbox" aria-hidden="true">' + UI.icon("tick", 18) + "</span><span>" + line.text + (got ? ' <em class="lw-small">given</em>' : "") + "</span></label></li>";
      }
      return '<li class="' + (got ? "is-got" : "is-gap") + '"><span class="lw-tickbox" aria-hidden="true">' + (got ? UI.icon("tick", 18) : "") + '</span><span><span class="lw-sr">' + (got ? "Given: " : "Missed: ") + "</span>" + line.text + "</span></li>";
    }).join("") + "</ul>";
  };

  UI.answerKey = function (q, result) {
    var d = (result && result.detail) || {}, h = "";
    if (q.kind === "mcq") h = '<p class="lw-key-line"><b>The answer:</b> ' + q.options[q.answer] + "</p>";
    else if (q.kind === "setstraight") h = '<p class="lw-key-line"><b>What is wrong:</b> ' + q.options[q.answer] + '</p><blockquote class="lw-slip lw-slip--right">' + q.right + "</blockquote>";
    else if (q.kind === "spot") h = '<p class="lw-key-line"><b>The wrong line:</b> <s>' + q.lines[q.answer] + '</s></p><blockquote class="lw-slip lw-slip--right">' + q.fix + "</blockquote>";
    else if (q.kind === "numeric") {
      var hint = d.near ? "Close. Check your rounding." : d.powerOfTen ? "Right digits, wrong power of ten." : d.signSlip ? "Check the sign."
        : d.percentSlip ? "That is the fraction, the answer line is in %." : (d.reason === "unit" ? "The answer line is in " + UI.esc(q.answer.unit) + "." : d.reason === "unit-missing" ? "This one needs its unit written." : "");
      h = (hint ? '<p class="lw-key-line">' + hint + "</p>" : "") + '<p class="lw-key-line"><b>The answer:</b> ' + UI.esc(q.answer.value) + (q.answer.unit ? " " + UI.esc(q.answer.unit) : "") + "</p>" +
        (q.working && q.working.length ? '<ol class="lw-working">' + q.working.map(function (w) { return "<li>" + w + "</li>"; }).join("") + "</ol>" : "");
    } else if (q.kind === "order") h = '<p class="lw-key-line"><b>The order:</b></p><ol class="lw-working">' + q.items.map(function (w) { return "<li>" + w + "</li>"; }).join("") + "</ol>";
    else if (q.kind === "match") h = '<p class="lw-key-line"><b>The pairs:</b></p><ul class="lw-working">' + q.pairs.map(function (p) { return "<li>" + p[0] + " : " + p[1] + "</li>"; }).join("") + "</ul>";
    else if (q.kind === "short") h = (q.model ? '<p class="lw-key-line"><b>A full-mark answer:</b> ' + q.model + "</p>" : "");
    if (d.decimalComma) h += '<p class="lw-key-line">In the exam, write a decimal point, not a comma.</p>';
    return h;
  };
})();
