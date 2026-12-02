const EYE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3l18 18"/></svg>';
const T = {
  th: {
    title: "Self Service Password Reset",
    sub: "กรอกรหัสผ่านปัจจุบัน แล้วตั้งรหัสผ่านใหม่",
    user: "ชื่อผู้ใช้",
    old: "รหัสผ่านปัจจุบัน",
    new: "รหัสผ่านใหม่",
    conf: "ยืนยันรหัสผ่านใหม่",
    go: "เปลี่ยนรหัสผ่าน",
    going: "กำลังเปลี่ยนรหัสผ่าน…",
    show: "แสดงรหัสผ่าน",
    hide: "ซ่อนรหัสผ่าน",
    caps: "Caps Lock เปิดอยู่",
    req: "เงื่อนไขรหัสผ่านใหม่",
    tip: "เคล็ดลับ: ใช้วลียาว ๆ ที่จำง่าย และไม่ใช้ข้อมูลส่วนตัว เช่น วันเกิด เบอร์โทรศัพท์ หรือชื่อของตัวเอง",
    foot: "ลืมรหัสผ่าน? กรุณาติดต่อ Helpdesk",
    again: "ทำรายการอีกครั้ง",
    dh: "เปลี่ยนรหัสผ่านสำเร็จ",
    dp: "ใช้รหัสผ่านใหม่ในการเข้าสู่ระบบครั้งถัดไป",
    ck: {
      len: "ยาวอย่างน้อย 8 ตัวอักษร",
      lower: "ตัวพิมพ์เล็ก (a-z)",
      upper: "ตัวพิมพ์ใหญ่ (A-Z)",
      digit: "ตัวเลข (0-9)",
      special: "อักขระพิเศษ (เช่น ! @ #)",
      nouser: "ไม่มีชื่อผู้ใช้อยู่ในรหัสผ่าน",
      noold: "ไม่ซ้ำกับรหัสผ่านปัจจุบัน",
    },
    lv: ["อ่อน", "พอใช้", "ดี", "แข็งแรงมาก"],
    match: "รหัสผ่านตรงกัน",
    nomatch: "รหัสผ่านยังไม่ตรงกัน",
    e: {
      INVALID_CREDENTIALS:
        "ชื่อผู้ใช้หรือรหัสผ่านปัจจุบันไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
      POLICY: "รหัสผ่านใหม่ไม่ตรงตามเงื่อนไข",
      SAME_PASSWORD: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน",
      AD_POLICY:
        "ระบบไม่รับรหัสผ่านใหม่นี้ เช่น เคยใช้มาก่อน หรือเพิ่งเปลี่ยนไปไม่นาน กรุณาลองรหัสอื่น",
      LOCKED: "บัญชีถูกล็อก กรุณาติดต่อ Helpdesk",
      ERROR:
        "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง หากยังไม่ได้ให้ติดต่อ Helpdesk",
      RATE: "ลองหลายครั้งเกินไป กรุณารอ 5 นาทีแล้วลองใหม่",
    },
  },
  en: {
    title: "Self Service Password Reset",
    sub: "Enter your current password, then choose a new one",
    user: "User name",
    old: "Current password",
    new: "New password",
    conf: "Confirm new password",
    go: "Change password",
    going: "Changing password…",
    show: "Show password",
    hide: "Hide password",
    caps: "Caps Lock is on",
    req: "New password requirements",
    tip: "Tip: use a long, memorable phrase and avoid personal info such as birthday, phone number or your name.",
    foot: "Forgot your password? Please contact the Helpdesk.",
    again: "Start over",
    dh: "Password changed",
    dp: "Use your new password the next time you sign in.",
    ck: {
      len: "At least 8 characters",
      lower: "Lowercase (a-z)",
      upper: "Uppercase (A-Z)",
      digit: "Number (0-9)",
      special: "Special character (e.g. ! @ #)",
      nouser: "Doesn't contain your user name",
      noold: "Differs from current password",
    },
    lv: ["Weak", "Fair", "Good", "Very strong"],
    match: "Passwords match",
    nomatch: "Passwords don't match yet",
    e: {
      INVALID_CREDENTIALS:
        "Incorrect user name or current password. Please check and try again.",
      POLICY: "New password doesn't meet the requirements.",
      SAME_PASSWORD: "New password must differ from the current one.",
      AD_POLICY:
        "The system rejected this password (e.g. used before, or changed too recently). Try another one.",
      LOCKED: "Account is locked. Please contact the Helpdesk.",
      ERROR:
        "Temporary system error. Please try again, or contact the Helpdesk.",
      RATE: "Too many attempts. Please wait 5 minutes.",
    },
  },
};
const $ = (id) => document.getElementById(id),
  COL = ["#d32f2f", "#f57c00", "#2e9d57", "#1565c0"];
let lang = localStorage.getItem("lang") || "th",
  prefix = "",
  busy = false;

function render() {
  const t = T[lang];
  document.documentElement.lang = lang;
  $("t_title").textContent = t.title;
  $("t_sub").textContent = t.sub;
  $("t_user").textContent = t.user;
  $("t_old").textContent = t.old;
  $("t_new").textContent = t.new;
  $("t_conf").textContent = t.conf;
  $("tip").textContent = t.tip;
  $("t_req").textContent = t.req;
  $("foot").textContent = t.foot;
  $("golabel").textContent = busy ? t.going : t.go;
  $("caps").textContent = "⚠ " + t.caps;
  $("d_h").textContent = t.dh;
  $("d_p").textContent = t.dp;
  $("again").textContent = t.again;
  $("b_th").setAttribute("aria-pressed", lang == "th");
  $("b_en").setAttribute("aria-pressed", lang == "en");
  document.querySelectorAll(".eye").forEach((b) => {
    b.innerHTML = EYE;
    b.setAttribute(
      "aria-label",
      b.getAttribute("aria-pressed") == "true" ? t.hide : t.show,
    );
  });
  validate();
}
$("b_th").onclick = () => {
  lang = "th";
  localStorage.setItem("lang", lang);
  render();
};
$("b_en").onclick = () => {
  lang = "en";
  localStorage.setItem("lang", lang);
  render();
};

// Show or hide password fields.
document.querySelectorAll(".eye").forEach(
  (b) =>
    (b.onclick = () => {
      const i = $(b.dataset.for),
        on = i.type == "password";
      i.type = on ? "text" : "password";
      b.setAttribute("aria-pressed", on);
      b.setAttribute("aria-label", on ? T[lang].hide : T[lang].show);
      i.focus();
    }),
);

// Accept a user name with or without the domain prefix.
function sam() {
  return $("u").value.replace(/^.*\\/, "").trim();
}
$("u").addEventListener("input", () => {
  const v = $("u").value;
  if (v.includes("\\")) $("u").value = v.replace(/^.*\\/, "");
  clearErr();
  validate();
});

// Caps Lock
function caps(e) {
  const on = e.getModifierState && e.getModifierState("CapsLock");
  $("caps").classList.toggle(
    "on",
    (!!on &&
      e.target.type !== undefined &&
      ["o", "n", "c"].includes(e.target.id)) ||
      (!!on &&
        e.target.type == "text" &&
        ["o", "n", "c"].includes(e.target.id)),
  );
}
["o", "n", "c"].forEach((id) => {
  $(id).addEventListener("keydown", caps);
  $(id).addEventListener("keyup", caps);
  $(id).addEventListener("blur", () => $("caps").classList.remove("on"));
});

function checks() {
  const n = $("n").value,
    o = $("o").value,
    u = sam().toLowerCase();
  return {
    len: n.length >= 8,
    lower: /[a-z]/.test(n),
    upper: /[A-Z]/.test(n),
    digit: /\d/.test(n),
    special: /[^A-Za-z0-9]/.test(n),
    nouser: !(u.length >= 3 && n.toLowerCase().includes(u)),
    noold: !(o && n === o),
  };
}
function validate() {
  const t = T[lang],
    c = checks(),
    n = $("n").value,
    cf = $("c").value;
  $("checks").innerHTML = Object.keys(t.ck)
    .map((k) => `<li class="${n && c[k] ? "pass" : ""}">${t.ck[k]}</li>`)
    .join("");
  const base = ["len", "lower", "upper", "digit", "special"].filter(
    (k) => c[k],
  ).length;
  let lv = base <= 2 ? 0 : base < 5 ? 1 : n.length >= 12 ? 3 : 2;
  document
    .querySelectorAll(".meter i")
    .forEach(
      (b, i) => (b.style.background = n && i <= lv ? COL[lv] : ""),
    );
  $("mlabel").textContent = n ? t.lv[lv] : "";
  $("mlabel").style.color = n ? COL[lv] : "";
  const m = n === cf;
  $("chint").textContent = cf ? (m ? "✓ " + t.match : t.nomatch) : "";
  $("chint").style.color = m ? "var(--ok)" : "var(--err)";
  const ok =
    sam() && $("o").value && Object.values(c).every(Boolean) && cf && m;
  $("go").disabled = !ok || busy;
}
["o", "n", "c"].forEach((id) =>
  $(id).addEventListener("input", () => {
    clearErr();
    validate();
  }),
);

function showErr(msg) {
  const a = $("alert");
  a.textContent = msg;
  a.classList.add("on");
}
function clearErr() {
  $("alert").classList.remove("on");
  ["cu", "co", "cn"].forEach((i) => $(i).classList.remove("bad"));
}

$("f").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("go").disabled) return;
  busy = true;
  $("go").classList.add("busy");
  $("golabel").textContent = T[lang].going;
  $("go").disabled = true;
  clearErr();
  try {
    const r = await fetch("/api/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: (prefix ? prefix + "\\" : "") + sam(),
        oldPassword: $("o").value,
        newPassword: $("n").value,
      }),
    });
    if (r.status == 429) {
      showErr(T[lang].e.RATE);
    } else {
      const d = await r.json().catch(() => ({ error: "ERROR" }));
      if (d.ok) {
        ["o", "n", "c"].forEach((k) => ($(k).value = ""));
        $("card").classList.add("finished");
        $("again").focus();
        return;
      }
      showErr(
        (T[lang].e[d.error] || T[lang].e.ERROR) +
          (d.detail ? " [" + d.detail + "]" : ""),
      );
      if (d.error == "INVALID_CREDENTIALS") {
        $("cu").classList.add("bad");
        $("co").classList.add("bad");
        $("o").value = "";
        $("o").focus();
      } else if (
        d.error == "AD_POLICY" ||
        d.error == "POLICY" ||
        d.error == "SAME_PASSWORD"
      ) {
        $("cn").classList.add("bad");
        $("n").value = "";
        $("c").value = "";
        $("n").focus();
      }
    }
  } catch {
    showErr(T[lang].e.ERROR);
  } finally {
    busy = false;
    $("go").classList.remove("busy");
    $("golabel").textContent = T[lang].go;
    validate();
  }
});

$("again").onclick = () => {
  $("card").classList.remove("finished");
  $("f").reset();
  clearErr();
  validate();
  $("u").focus();
};

fetch("/api/config")
  .then((r) => r.json())
  .then((d) => {
    prefix = d.prefix || "";
    $("pre").textContent = prefix ? prefix + "\\" : "";
    $("pre").style.display = prefix ? "flex" : "none";
  })
  .catch(() => {
    $("pre").style.display = "none";
  });
const lg = $("logo"),
  showLogo = () => {
    lg.hidden = false;
    $("badge").style.display = "none";
  };
if (lg.complete && lg.naturalWidth) showLogo();
else lg.onload = showLogo;
render();
$("u").focus();
