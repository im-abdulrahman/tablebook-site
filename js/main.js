const VALID_SCREENS = ["overview", "features", "pricing", "guide", "about", "contact", "download"];
const DEFAULT_SCREEN = "overview";

function normalizeScreenName(screenName) {
  const cleaned = String(screenName || DEFAULT_SCREEN)
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/^screen-/, "")
    .replace(/^\/+|\/+$/g, "");

  return VALID_SCREENS.includes(cleaned) ? cleaned : DEFAULT_SCREEN;
}

function getScreenFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const queryScreen = params.get("screen");
  if (queryScreen) {
    return normalizeScreenName(queryScreen);
  }

  if (window.location.hash) {
    return normalizeScreenName(window.location.hash);
  }

  const segments = window.location.pathname.split("/").filter(Boolean);
  const lastSegment = segments[segments.length - 1] || "";
  if (lastSegment && lastSegment.toLowerCase() !== "index.html") {
    return normalizeScreenName(lastSegment);
  }

  return DEFAULT_SCREEN;
}

function updateScreenUrl(screenName, replace = false) {
  if (window.location.protocol === "file:") return;
  if (!window.history || typeof window.history.pushState !== "function") return;

  const target = normalizeScreenName(screenName);
  const nextPath = target === DEFAULT_SCREEN ? "/" : `/${target}`;

  if (window.location.pathname === nextPath && !window.location.search && !window.location.hash) {
    return;
  }

  const stateObj = { screen: target, guidePlayer: false };
  if (replace && typeof window.history.replaceState === "function") {
    window.history.replaceState(stateObj, "", nextPath);
  } else {
    window.history.pushState(stateObj, "", nextPath);
  }
}

function syncActiveNavState(screenName) {
  const target = normalizeScreenName(screenName);
  const tabs = document.querySelectorAll(".nav-tab, .nav-cta, .drawer-nav-btn");
  tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.screen === target);
  });
}

function isAnyModalOpen() {
  return Boolean(
    document.getElementById("demoModal")?.classList.contains("open") ||
    document.getElementById("downloadDialogModal")?.classList.contains("open")
  );
}

// HEADER SCREEN SWITCHER
function switchScreen(screenName, options = {}) {
  const target = normalizeScreenName(screenName);
  const { updateUrl = true, replaceUrl = false, showGuidePlayerOnMobile = false } = options;

  const panels = document.querySelectorAll(".screen-panel");
  const heroEl = document.querySelector(".hero");

  panels.forEach((panel) => {
    panel.classList.toggle("active", panel.id === `screen-${target}`);
  });

  syncActiveNavState(target);

  if (heroEl) {
    heroEl.classList.remove("hide-bg-shape");
  }

  if (target === "guide") {
    if (showGuidePlayerOnMobile && isMobileGuideViewport()) {
      setMobileGuidePlayerOpen(true);
    } else {
      setMobileGuidePlayerOpen(false);
    }
  } else {
    setMobileGuidePlayerOpen(false);
  }

  if (updateUrl) {
    updateScreenUrl(target, replaceUrl);
  }
}

window.addEventListener("popstate", (event) => {
  const state = event.state;
  if (state && state.screen) {
    const target = normalizeScreenName(state.screen);
    switchScreen(target, {
      updateUrl: false,
      showGuidePlayerOnMobile: target === "guide" && Boolean(state.guidePlayer)
    });
    return;
  }

  const target = getScreenFromUrl();
  switchScreen(target, { updateUrl: false, showGuidePlayerOnMobile: false });
});

function initScreenFromUrl() {
  const initialScreen = getScreenFromUrl();
  switchScreen(initialScreen, { updateUrl: false, showGuidePlayerOnMobile: false });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initScreenFromUrl);
} else {
  initScreenFromUrl();
}

// CLICK-TO-COPY SUPPORT PHONE NUMBER
const phoneCopyTimers = new WeakMap();

async function copyPhoneNumber(phoneText, buttonEl) {
  const valueToCopy = String(phoneText || "+91 9172551570").trim();

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(valueToCopy);
    } else {
      throw new Error("Clipboard API unavailable");
    }
  } catch (_) {
    const tempInput = document.createElement("textarea");
    tempInput.value = valueToCopy;
    tempInput.setAttribute("readonly", "");
    tempInput.style.position = "fixed";
    tempInput.style.opacity = "0";
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand("copy");
    tempInput.remove();
  }

  if (!buttonEl) return;

  const labelEl = buttonEl.querySelector(".phone-copy-label");
  if (!buttonEl.dataset.originalLabel) {
    buttonEl.dataset.originalLabel = labelEl ? labelEl.textContent : valueToCopy;
  }

  if (labelEl) {
    labelEl.textContent = "Copied!";
  }
  buttonEl.classList.add("is-copied");

  const existingTimer = phoneCopyTimers.get(buttonEl);
  if (existingTimer) clearTimeout(existingTimer);

  const timer = setTimeout(() => {
    if (labelEl) {
      labelEl.textContent = buttonEl.dataset.originalLabel;
    }
    buttonEl.classList.remove("is-copied");
  }, 1600);

  phoneCopyTimers.set(buttonEl, timer);
}

// MOBILE SIDE MENU CONTROLS
function openMobileMenu() {
  const drawer = document.getElementById("mobileSideMenu");
  const backdrop = document.getElementById("mobileDrawerBackdrop");
  const menuBtn = document.getElementById("mobileMenuBtn");

  if (drawer) {
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
  }
  if (backdrop) {
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
  }
  if (menuBtn) {
    menuBtn.setAttribute("aria-expanded", "true");
  }
  document.body.style.overflow = "hidden";
}

function closeMobileMenu() {
  const drawer = document.getElementById("mobileSideMenu");
  const backdrop = document.getElementById("mobileDrawerBackdrop");
  const menuBtn = document.getElementById("mobileMenuBtn");

  if (drawer) {
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
  }
  if (backdrop) {
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  }
  if (menuBtn) {
    menuBtn.setAttribute("aria-expanded", "false");
  }

  if (!isAnyModalOpen()) {
    document.body.style.overflow = "";
  }
}

function toggleMobileMenu() {
  const drawer = document.getElementById("mobileSideMenu");
  if (drawer?.classList.contains("open")) {
    closeMobileMenu();
  } else {
    openMobileMenu();
  }
}

function selectMobileScreen(screenName) {
  switchScreen(screenName);
  closeMobileMenu();
}

// 1. RIGHT-SIDE TOP-IN / BOTTOM-OUT LOOPING 5-PNG SHOWCASE
const frames = document.querySelectorAll(".png-slide");
const stageDots = document.querySelectorAll(".stage-dot");
const pngTopTag = document.getElementById("pngTopTag");
const stageCaption = document.getElementById("stageCaption");

let activeFrameIndex = 0;
let slideTimer = null;

function updateLabels(targetFrame) {
  if (!targetFrame) return;

  if (pngTopTag) {
    pngTopTag.textContent = targetFrame.dataset.tag || targetFrame.dataset.title || "";
    pngTopTag.classList.remove("tag-enter");
    void pngTopTag.offsetWidth;
    pngTopTag.classList.add("tag-enter");
  }

  if (stageCaption) {
    stageCaption.textContent = targetFrame.dataset.title || "";
  }
}

function renderFrame(nextIndex) {
  if (frames.length === 0) return;

  const targetIndex = (nextIndex + frames.length) % frames.length;
  const previousFrame = frames[activeFrameIndex];
  const nextFrame = frames[targetIndex];

  frames.forEach((frame) => {
    frame.classList.remove("active", "leaving");
  });

  if (previousFrame && previousFrame !== nextFrame) {
    previousFrame.classList.add("leaving");
    setTimeout(() => {
      previousFrame.classList.remove("leaving");
    }, 570);
  }

  nextFrame.classList.add("active");
  activeFrameIndex = targetIndex;

  stageDots.forEach((dot, idx) => {
    dot.classList.toggle("active", idx === activeFrameIndex);
  });

  updateLabels(nextFrame);
}

function goToSlide(index) {
  if (index === activeFrameIndex) return;
  renderFrame(index);
  restartSlideLoop();
}

function restartSlideLoop() {
  clearInterval(slideTimer);
  slideTimer = setInterval(() => {
    renderFrame(activeFrameIndex + 1);
  }, 3400);
}

if (frames.length > 0) {
  frames[0].classList.add("active");
  stageDots.forEach((dot, idx) => {
    dot.classList.toggle("active", idx === 0);
  });
  updateLabels(frames[0]);
  restartSlideLoop();
}

// 2. DOWNLOAD DIALOG WITH INSTALL VIDEO + ROUND PROGRESS RING
const INSTALL_GUIDE_VIDEO_ID = "eoB2Hgn0vTI";
const ROUND_RING_CIRCUMFERENCE = 2 * Math.PI * 32; // r = 32 -> ~201.06

const DOWNLOAD_FILES = {
  full: {
    url: "https://raw.githubusercontent.com/usa01gaming/tablebook/main/TableBook_Setup_v7.0.1.exe",
    label: "TableBook Pro (.exe)",
    badge: "TableBook Pro • Windows Setup",
    fileName: "TableBook_Setup_v7.0.1.exe"
  },
  demo: {
    url: "https://raw.githubusercontent.com/usa01gaming/tablebook/main/TableBook_Trial.exe",
    label: "Trial Version (.exe)",
    badge: "Trial Version • Windows Setup",
    fileName: "TableBook_Trial.exe"
  }
};

let activeDownloadType = "full";
let roundProgressTimer = null;

function getYouTubeEmbedUrl(videoId, autoplay = false) {
  const cleanId = encodeURIComponent(String(videoId || "").trim());
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1"
  });
  if (autoplay) {
    params.set("autoplay", "1");
  }
  return `https://www.youtube.com/embed/${cleanId}?${params.toString()}`;
}

function setRoundProgressValue(percent) {
  const clamped = Math.max(0, Math.min(100, percent));
  const circleEl = document.getElementById("roundProgressCircle");
  const textEl = document.getElementById("roundProgressPercent");

  if (circleEl) {
    const offset = ROUND_RING_CIRCUMFERENCE * (1 - clamped / 100);
    circleEl.style.strokeDasharray = String(ROUND_RING_CIRCUMFERENCE);
    circleEl.style.strokeDashoffset = String(offset);
    circleEl.classList.toggle("is-complete", clamped >= 100);
  }

  if (textEl) {
    textEl.textContent = `${Math.round(clamped)}%`;
  }
}

function resetDownloadDialogState() {
  clearInterval(roundProgressTimer);
  roundProgressTimer = null;

  const startBtn = document.getElementById("dialogStartDownloadBtn");
  const progressBox = document.getElementById("roundProgressBox");
  const progressTitle = document.getElementById("roundProgressTitle");
  const progressSub = document.getElementById("roundProgressSub");

  if (startBtn) {
    startBtn.hidden = false;
    startBtn.disabled = false;
  }
  if (progressBox) {
    progressBox.hidden = true;
  }
  if (progressTitle) {
    progressTitle.textContent = "Preparing download...";
  }
  if (progressSub) {
    progressSub.textContent = "Starting file transfer from GitHub";
  }
  setRoundProgressValue(0);
}

function openDownloadDialog(type = "full") {
  const modal = document.getElementById("downloadDialogModal");
  if (!modal) return;

  activeDownloadType = DOWNLOAD_FILES[type] ? type : "full";
  const target = DOWNLOAD_FILES[activeDownloadType];

  resetDownloadDialogState();

  const badgeEl = document.getElementById("downloadDialogBadge");
  const btnLabelEl = document.getElementById("dialogDownloadBtnLabel");
  const iframeEl = document.getElementById("downloadGuideIframe");

  if (badgeEl) badgeEl.textContent = target.badge;
  if (btnLabelEl) btnLabelEl.textContent = `Download ${target.label}`;
  if (iframeEl) {
    iframeEl.src = getYouTubeEmbedUrl(INSTALL_GUIDE_VIDEO_ID, false);
  }

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeDownloadDialog() {
  const modal = document.getElementById("downloadDialogModal");
  if (!modal) return;

  clearInterval(roundProgressTimer);
  roundProgressTimer = null;

  const iframeEl = document.getElementById("downloadGuideIframe");
  if (iframeEl) {
    iframeEl.src = "";
  }

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");

  if (!isAnyModalOpen()) {
    document.body.style.overflow = "";
  }
}

function triggerGitHubFileDownload(target) {
  const link = document.createElement("a");
  link.href = target.url;
  link.setAttribute("download", target.fileName || "");
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function triggerDialogFileDownload() {
  const target = DOWNLOAD_FILES[activeDownloadType] || DOWNLOAD_FILES.full;
  const startBtn = document.getElementById("dialogStartDownloadBtn");
  const progressBox = document.getElementById("roundProgressBox");
  const progressTitle = document.getElementById("roundProgressTitle");
  const progressSub = document.getElementById("roundProgressSub");

  if (startBtn) {
    startBtn.hidden = true;
    startBtn.disabled = true;
  }
  if (progressBox) {
    progressBox.hidden = false;
  }

  setRoundProgressValue(8);
  if (progressTitle) {
    progressTitle.textContent = `Downloading ${target.fileName}...`;
  }
  if (progressSub) {
    progressSub.textContent = "Connecting to GitHub...";
  }

  triggerGitHubFileDownload(target);

  let progress = 8;
  clearInterval(roundProgressTimer);
  roundProgressTimer = setInterval(() => {
    progress += 14;
    if (progress > 100) progress = 100;

    setRoundProgressValue(progress);
    if (progressSub) {
      progressSub.textContent =
        progress < 100
          ? `Preparing installer package (${progress}%)`
          : "Download started — check your browser downloads.";
    }

    if (progress >= 100) {
      clearInterval(roundProgressTimer);
      roundProgressTimer = null;
      if (progressTitle) {
        progressTitle.textContent = `${target.fileName} Ready`;
      }
    }
  }, 130);
}

// PRICING PLAN SELECTION
const DEFAULT_NO_PLAN_LABEL = "No Plan Choose";
let selectedDemoPlan = DEFAULT_NO_PLAN_LABEL;

function getRequestForLabel() {
  const cleanPlan = (selectedDemoPlan || "").trim();
  return `Request for "${cleanPlan || DEFAULT_NO_PLAN_LABEL}"`;
}

function selectPlanAndOpenDemo(planLabel) {
  selectedDemoPlan = (planLabel || "").trim() || DEFAULT_NO_PLAN_LABEL;
  openDemoModal(true);
}

// 3. FREE DEMO BOOK MODAL & SUBMISSION (WEB3FORMS + DONE SCREEN + OPTIONAL WHATSAPP)
const WEB3FORMS_ACCESS_KEY = "a9a05d21-2620-4b76-ac38-f9807ccc0082";
const DEMO_WHATSAPP_NUMBER = "919172551570";

const demoModal = document.getElementById("demoModal");

function resetDemoModalView() {
  const formEl = document.getElementById("demoForm");
  const doneEl = document.getElementById("demoDoneScreen");
  const statusEl = document.getElementById("demoFormStatus");

  if (formEl) formEl.hidden = false;
  if (doneEl) doneEl.hidden = true;
  if (statusEl) {
    statusEl.textContent = "";
    statusEl.className = "demo-form-status";
  }
}

function showDemoDoneScreen() {
  const formEl = document.getElementById("demoForm");
  const doneEl = document.getElementById("demoDoneScreen");
  const statusEl = document.getElementById("demoFormStatus");

  if (statusEl) {
    statusEl.textContent = "";
    statusEl.className = "demo-form-status";
  }

  if (formEl) {
    formEl.hidden = true;
  }

  if (doneEl) {
    doneEl.hidden = false;

    const animatedNodes = doneEl.querySelectorAll(
      ".demo-done-badge, .demo-check-path, .burst-particle, .burst-shape, .demo-done-pill, .demo-done-title, .demo-done-lead, .demo-done-btn"
    );

    animatedNodes.forEach((node) => {
      node.style.animation = "none";
      void node.offsetWidth;
      node.style.animation = "";
    });
  }
}

function openDemoModal(keepSelectedPlan = false) {
  if (!demoModal) return;
  if (!keepSelectedPlan) {
    selectedDemoPlan = DEFAULT_NO_PLAN_LABEL;
  }
  resetDemoModalView();
  demoModal.classList.add("open");
  demoModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  const nameInput = document.getElementById("demoName");
  if (nameInput) nameInput.focus();
}

function closeDemoModal() {
  if (!demoModal) return;
  selectedDemoPlan = DEFAULT_NO_PLAN_LABEL;
  demoModal.classList.remove("open");
  demoModal.setAttribute("aria-hidden", "true");
  if (!isAnyModalOpen()) {
    document.body.style.overflow = "";
  }
  setTimeout(resetDemoModalView, 150);
}

// Close modal on backdrop click or Escape key
document.addEventListener("click", (event) => {
  const dlModal = document.getElementById("downloadDialogModal");
  if (dlModal && dlModal.classList.contains("open") && event.target === dlModal) {
    closeDownloadDialog();
  }
  if (demoModal && demoModal.classList.contains("open") && event.target === demoModal) {
    closeDemoModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const dlModal = document.getElementById("downloadDialogModal");
  if (dlModal && dlModal.classList.contains("open")) {
    closeDownloadDialog();
    return;
  }
  if (demoModal && demoModal.classList.contains("open")) {
    closeDemoModal();
  }
});

function buildDemoMessage(name, address, pincode, contact) {
  return (
    `Free Demo Book Request - TableBook:\n` +
    `${getRequestForLabel()}\n` +
    `Name: ${name}\n` +
    `Address: ${address}\n` +
    `Pincode: ${pincode || "N/A"}\n` +
    `Contact Number: +91 ${contact}`
  );
}

async function submitDemoForm(event) {
  event.preventDefault();

  const nameInput = document.getElementById("demoName");
  const addressInput = document.getElementById("demoAddress");
  const pincodeInput = document.getElementById("demoPincode");
  const contactInput = document.getElementById("demoContact");
  const statusEl = document.getElementById("demoFormStatus");
  const submitBtn = document.getElementById("demoSubmitBtn");

  if (!nameInput || !addressInput || !pincodeInput || !contactInput) return;

  const name = nameInput.value.trim();
  const address = addressInput.value.trim();
  const pincode = pincodeInput.value.replace(/\D/g, "").slice(0, 6);
  const contact = contactInput.value.replace(/\D/g, "").slice(-10);

  if (!name || !address) {
    if (statusEl) {
      statusEl.textContent = "Please fill in your name and address.";
      statusEl.className = "demo-form-status is-error";
    }
    return;
  }

  if (contact.length !== 10) {
    if (statusEl) {
      statusEl.textContent = "Please enter a valid 10-digit contact number.";
      statusEl.className = "demo-form-status is-error";
    }
    contactInput.focus();
    return;
  }

  if (!WEB3FORMS_ACCESS_KEY || WEB3FORMS_ACCESS_KEY === "YOUR_FREE_WEB3FORMS_KEY") {
    if (statusEl) {
      statusEl.textContent = "Add your Web3Forms access key first, or use WhatsApp below.";
      statusEl.className = "demo-form-status is-error";
    }
    return;
  }

  if (submitBtn) submitBtn.disabled = true;
  if (statusEl) {
    statusEl.textContent = "Booking your demo...";
    statusEl.className = "demo-form-status";
  }

  try {
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        access_key: WEB3FORMS_ACCESS_KEY,
        subject: `New TableBook Demo Request: ${name} (${contact})`,
        from_name: "TableBook Counter Billing",
        botcheck: "",
        Request_For: getRequestForLabel(),
        Name: name,
        Address: address,
        Pincode: pincode || "N/A",
        Contact_Number: `+91 ${contact}`
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Submission failed");
    }

    event.target.reset();
    showDemoDoneScreen();
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = "Could not send right now. Please try again or use WhatsApp.";
      statusEl.className = "demo-form-status is-error";
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function openDemoWhatsAppFallback() {
  const name = (document.getElementById("demoName")?.value || "").trim() || "Customer";
  const address = (document.getElementById("demoAddress")?.value || "").trim() || "N/A";
  const pincode = (document.getElementById("demoPincode")?.value || "").replace(/\D/g, "").slice(0, 6) || "N/A";
  const contact = (document.getElementById("demoContact")?.value || "").replace(/\D/g, "").slice(-10) || "N/A";

  const encoded = encodeURIComponent(buildDemoMessage(name, address, pincode, contact));
  window.open(`https://wa.me/${DEMO_WHATSAPP_NUMBER}?text=${encoded}`, "_blank", "noopener,noreferrer");
}

// 4. USER GUIDE VIDEOS LIST (ENGLISH + HINDI + NUMBERING 1-11 + WEBVIEW / PLAYLIST LAUNCH)
const GUIDE_PLAYLIST_ID = "YOUR_PLAYLIST_ID";

const GUIDE_VIDEOS = [
  {
    number: 1,
    titleEn: "How to download and install",
    titleHi: "डाउनलोड और इंस्टॉल कैसे करें",
    videoId: "eoB2Hgn0vTI"
  },
  {
    number: 2,
    titleEn: "Table & section creation",
    titleHi: "टेबल और सेक्शन कैसे बनाएं",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 3,
    titleEn: "Products & Groupds Creation",
    titleHi: "प्रोडक्ट्स और ग्रुप्स कैसे बनाएं",
    videoId: "u0cPWB-HVVo"
  },
  {
    number: 4,
    titleEn: "Staff and Waiter Creation",
    titleHi: "स्टाफ और वेटर कैसे बनाएं",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 5,
    titleEn: "Print Your 1st Bill",
    titleHi: "पहला बिल प्रिंट कैसे करें",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 6,
    titleEn: "Printer Settings",
    titleHi: "प्रिंटर सेटिंग्स कैसे करें",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 7,
    titleEn: "Print Kot",
    titleHi: "केओटी (KOT) प्रिंट कैसे करें",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 8,
    titleEn: "Discount and Settelment",
    titleHi: "डिस्काउंट और बिल सेटलमेंट",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 9,
    titleEn: "How to Split Bill",
    titleHi: "बिल स्प्लिट कैसे करें",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 10,
    titleEn: "Sales Report",
    titleHi: "सेल्स रिपोर्ट कैसे देखें",
    videoId: "dQw4w9WgXcQ"
  },
  {
    number: 11,
    titleEn: "Analytics Dashboard",
    titleHi: "एनालिटिक्स डैशबोर्ड कैसे देखें",
    videoId: "dQw4w9WgXcQ"
  }
];

let selectedGuideIndex = 0;

function isMobileGuideViewport() {
  return window.innerWidth <= 960;
}

function setMobileGuidePlayerOpen(open) {
  const sheet = document.querySelector("#screen-guide .guide-sheet");
  if (!sheet) return;
  sheet.classList.toggle("is-mobile-player-open", Boolean(open));
}

function stopGuideIframePlayback() {
  const iframeEl = document.getElementById("guideYouTubeIframe");
  if (iframeEl) {
    iframeEl.src = "";
  }
}

function backToGuideTopicsList(useHistoryBack = false) {
  setMobileGuidePlayerOpen(false);
  stopGuideIframePlayback();

  if (
    useHistoryBack &&
    window.history &&
    window.history.state &&
    window.history.state.screen === "guide" &&
    window.history.state.guidePlayer
  ) {
    window.history.back();
  }
}

function getYouTubePlaylistWebUrl(playlistId) {
  const cleanPlaylistId = encodeURIComponent(String(playlistId || "").trim());
  return `https://www.youtube.com/playlist?list=${cleanPlaylistId}`;
}

function isMobileDeviceForYouTubeApp() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
}

function launchYouTubePlaylistWithFallback(playlistId) {
  const cleanPlaylistId = String(playlistId || "").trim();
  const webUrl = getYouTubePlaylistWebUrl(cleanPlaylistId);
  const statusEl = document.getElementById("guideLaunchStatus");
  const ua = navigator.userAgent || "";
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  if (!isMobileDeviceForYouTubeApp()) {
    window.open(webUrl, "_blank", "noopener,noreferrer");
    if (statusEl) {
      statusEl.textContent = "Opened YouTube playlist in a new tab. WebView player stays ready here.";
    }
    return;
  }

  const mobileTargetUrl = isAndroid
    ? `intent://www.youtube.com/playlist?list=${encodeURIComponent(cleanPlaylistId)}#Intent;package=com.google.android.youtube;scheme=https;S.browser_fallback_url=${encodeURIComponent(webUrl)};end`
    : isIOS
      ? webUrl
      : webUrl;

  if (statusEl) {
    statusEl.textContent = "Opening YouTube playlist...";
  }

  let appOpened = false;
  const onVisibilityChange = () => {
    if (document.hidden) {
      appOpened = true;
      if (statusEl) {
        statusEl.textContent = "Opened playlist in YouTube app.";
      }
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange, { once: true });

  window.location.href = mobileTargetUrl;

  setTimeout(() => {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (!appOpened && !document.hidden) {
      window.location.assign(webUrl);
    }
  }, 900);
}

function selectGuideTopic(index, autoplay = true, options = {}) {
  if (!GUIDE_VIDEOS.length) return;

  const { pushMobileState = true } = options;
  const safeIndex = Math.max(0, Math.min(GUIDE_VIDEOS.length - 1, Number(index) || 0));
  selectedGuideIndex = safeIndex;
  const item = GUIDE_VIDEOS[safeIndex];

  const buttons = document.querySelectorAll(".guide-topic-item");
  buttons.forEach((btn, idx) => {
    const isActive = idx === safeIndex;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    const pill = btn.querySelector(".guide-play-pill");
    if (pill) {
      pill.textContent = isActive ? "Playing" : "Watch";
    }
  });

  const badgeEl = document.getElementById("guideActiveNumber");
  const titleEnEl = document.getElementById("guideActiveTitleEn");
  const titleHiEl = document.getElementById("guideActiveTitleHi");
  const iframeEl = document.getElementById("guideYouTubeIframe");
  const statusEl = document.getElementById("guideLaunchStatus");

  if (badgeEl) badgeEl.textContent = String(item.number);
  if (titleEnEl) titleEnEl.textContent = item.titleEn;
  if (titleHiEl) titleHiEl.textContent = item.titleHi;

  if (iframeEl) {
    iframeEl.src = getYouTubeEmbedUrl(item.videoId, autoplay);
  }

  if (statusEl) {
    statusEl.textContent = `Topic ${item.number}: ${item.titleEn} (${item.titleHi}) — WebView Player`;
  }

  if (isMobileGuideViewport() && autoplay) {
    setMobileGuidePlayerOpen(true);

    if (
      pushMobileState &&
      window.location.protocol !== "file:" &&
      window.history &&
      typeof window.history.pushState === "function" &&
      !(window.history.state && window.history.state.guidePlayer)
    ) {
      window.history.pushState(
        { screen: "guide", guidePlayer: true, topicIndex: safeIndex },
        "",
        window.location.pathname || "/guide"
      );
    }
  }
}

function openSelectedVideoInYouTubeApp() {
  launchYouTubePlaylistWithFallback(GUIDE_PLAYLIST_ID);
}

function renderGuideTopicsList() {
  const container = document.getElementById("guideTopicsList");
  if (!container) return;

  container.innerHTML = "";

  GUIDE_VIDEOS.forEach((item, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "guide-topic-item" + (index === selectedGuideIndex ? " is-active" : "");
    btn.setAttribute("role", "listitem");
    btn.setAttribute("aria-pressed", index === selectedGuideIndex ? "true" : "false");
    btn.onclick = () => selectGuideTopic(index, true, { pushMobileState: true });

    btn.innerHTML = `
      <span class="guide-num-badge" aria-hidden="true">${item.number}</span>
      <span class="guide-topic-text">
        <span class="guide-title-en">${item.titleEn}</span>
        <span class="guide-title-hi">${item.titleHi}</span>
      </span>
      <span class="guide-play-pill">${index === selectedGuideIndex ? "Playing" : "Watch"}</span>
    `;

    container.appendChild(btn);
  });

  selectGuideTopic(selectedGuideIndex, false, { pushMobileState: false });
  setMobileGuidePlayerOpen(false);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", renderGuideTopicsList);
} else {
  renderGuideTopicsList();
} 