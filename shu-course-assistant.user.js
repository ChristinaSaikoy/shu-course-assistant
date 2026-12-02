// ==UserScript==
// @name         上海大学选课助手
// @namespace    https://jwxt.shu.edu.cn/
// @version      1.0.0
// @description  上海大学教务选课助手，支持课程查询、教学班筛选和登录失效停机。
// @match        https://jwxt.shu.edu.cn/jwglxt/xsxk/*
// @match        https://byxk.shu.edu.cn/jwglxt/xsxk/*
// @run-at       document-idle
// @grant        none
// @license      MIT
// ==/UserScript==

// 说明：仅本地脚本，不依赖 @require、@downloadURL、远程自动更新。
// 明确手动点击“开始抢课”才执行；进入网页时只加载 UI。
// 为了访问页面已有的 jQuery/选课函数，采用 @grant none 主页面上下文。

(function bootRolandCourseGrabber() {
  "use strict";
  // 避免重复运行。已有手动脚本时不覆盖正在使用的实例。
  if (window.__ROLAND_CG_TAMPER_LOADED__) return;
  if (!/^https:\/\/(jwxt|byxk)\.shu\.edu\.cn$/i.test(location.origin)) return;
  if (!/^\/jwglxt\/xsxk\//i.test(location.pathname)) return;

  let startupAttempts = 0;
  let watcher = null;
  function initializeWhenReady() {
    if (window.__ROLAND_CG_TAMPER_LOADED__) return true;
    if (window.__AUTO_COURSE_GRABBER_LOADED__) {
      // 如果用户此前已粘贴过原版脚本，请不要覆盖该实例。
      console.info("[上海大学选课助手] 检测到已有抢课助手，油猴版不重复初始化");
      return true;
    }
    if (!document.body) return false;
    const candidates = document.querySelector(
      ".panel-heading.kc_head, #searchBox, #more, .outer_xkxx_list"
    );
    const knownSelectorRoute = /zzxk/i.test(location.pathname);
    if (!candidates && !knownSelectorRoute) return false;

    window.__ROLAND_CG_TAMPER_LOADED__ = true;
    try {

// 上游项目：https://github.com/ceilf6/Auto_courseGrabber
// 按 MIT 许可证发布，见同目录 LICENSE。

(function () {
  // ========= 防止重复粘贴/重复执行 =========
  const __CG_GLOBAL__ = typeof window !== "undefined" ? window : globalThis;
  const __CG_LOADED_KEY__ = "__AUTO_COURSE_GRABBER_LOADED__";
  const __CG_INSTANCE_KEY__ = "__AUTO_COURSE_GRABBER_INSTANCE_ID__";
  const __CG_REFRESH_LOCK_KEY__ = "__AUTO_COURSE_GRABBER_LAST_REFRESH_AT__";

  if (__CG_GLOBAL__[__CG_LOADED_KEY__]) {
    try {
      // 尝试停止旧实例（如果旧实例仍挂在 window.grab 上）
      if (__CG_GLOBAL__.grab && typeof __CG_GLOBAL__.grab.stop === "function") {
        __CG_GLOBAL__.grab.stop();
      }
    } catch (e) {
      // 忽略停止失败
    }
    console.warn(
      "[抢课脚本] 检测到脚本已加载过一次：已尝试停止旧实例，并将覆盖为新实例。",
    );
  }

  __CG_GLOBAL__[__CG_LOADED_KEY__] = true;
  __CG_GLOBAL__[__CG_INSTANCE_KEY__] =
    `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  ("use strict");

  const nativeArrayMap = Array.prototype.map;

  // 教务页面会替换 filter 和 some，按索引读取数组中的元素。
  function safeFilter(array, predicate) {
    const matches = [];
    for (let i = 0; i < array.length; i++) {
      if (i in array && predicate(array[i], i, array)) matches.push(array[i]);
    }
    return matches;
  }

  function safeSome(array, predicate) {
    for (let i = 0; i < array.length; i++) {
      if (i in array && predicate(array[i], i, array)) return true;
    }
    return false;
  }

  /**
   * 安全的数组 map 函数
   * 使用保存的原生 map 方法，避免被页面污染
   * @param {Array} array - 要映射的数组
   * @param {Function} callback - 映射回调函数
   * @returns {Array} - 映射后的数组
   */
  function safeMap(array, callback) {
    if (!array || !Array.isArray(array)) {
      return [];
    }
    try {
      return nativeArrayMap.call(array, callback);
    } catch (e) {
      // 如果原生方法也失败，回退到手动循环
      const result = [];
      for (let i = 0; i < array.length; i++) {
        try {
          result.push(callback(array[i], i, array));
        } catch (err) {
          result.push(undefined);
        }
      }
      return result;
    }
  }

  // ========== 配置参数 ==========
  // 支持多门课程同时抢课，格式: [{code: '课程号或课程名称', priority: 优先级, timeFilter: 时间过滤, teacherFilter: 教师过滤}]
  // code 字段支持两种输入方式：
  //   1. 课程号（纯数字）：如 '23286514'
  //   2. 课程名称（包含中文）：如 '机器学习'、'计算机控制'
  // 历史课程号仅作参考，防止跨学期误选；请在面板内重新添加目标课程。
  const TARGET_COURSES = [];

  const CHECK_INTERVAL = 2000; // 默认每2秒轮询，不建议进一步缩短
  const ALLOW_AUTOMATIC_DROP = false; // 安全默认值：换课须另行审核，不自动退掉保底课
  const MAX_ATTEMPTS = 3000; // 最大尝试次数
  const MAX_FAILED_ATTEMPTS = 10; // 最大连续失败次数
  const RETRY_DELAY = 3000; // 重试延迟(毫秒)
  const CONCURRENT_ENABLED = false; // 默认串行，避免多个弹窗相互干扰
  const CLICK2EXPEND_ENABLED = true; // 用户设置: 是否在 jQuery 后自动展开目标课程信息，用于时间筛选和教师筛选

  let click2expend_enabled = true; // 用于脚本自动关闭

  // 油猴版：仅持久化目标课配置，不持久化登录信息或开始/定时状态。
  const CG_TM_STORAGE_KEY = "roland.coursegrabber.courses.v1";
  function cgLoadLocalCourses() {
    try {
      const raw = window.localStorage.getItem(CG_TM_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length > 30) return;
      const saved = [];
      const seen = new Set();
      for (const item of parsed) {
        if (!item || typeof item !== "object") continue;
        const code = String(item.code || "").trim();
        if (!code || code.length > 80 || seen.has(code)) continue;
        if (item.replaceCode || item.replaceCodes) continue; // 不恢复危险的自动换课
        const priority = Number(item.priority);
        const c = { code, priority: Number.isInteger(priority) && priority >= 1 && priority <= 999 ? priority : 1 };
        for (const field of ["timeFilter", "teacherFilter"]) {
          if (Array.isArray(item[field])) {
            const values = safeFilter(item[field], v => typeof v === "string" && v.length > 0 && v.length <= 100).slice(0, 15);
            if (values.length) c[field] = values;
          }
        }
        saved.push(c);
        seen.add(code);
      }
      TARGET_COURSES.length = 0;
      TARGET_COURSES.push(...saved);
    } catch (e) {
      console.warn("[上海大学选课助手] 无法恢复上次目标课程配置（不影响使用）", e);
    }
  }
  function cgSaveLocalCourses() {
    try {
      const items = TARGET_COURSES.map(c => {
        if (typeof c === "string") return {code:c, priority:1};
        return {
          code:c.code, priority:c.priority,
          timeFilter:Array.isArray(c.timeFilter) ? c.timeFilter : [],
          teacherFilter:Array.isArray(c.teacherFilter) ? c.teacherFilter : []
        };
      });
      window.localStorage.setItem(CG_TM_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn("[上海大学选课助手] 本地保存失败", e);
    }
  }
  cgLoadLocalCourses();

  // ========== 过滤器配置 ==========
  // 全局时间过滤器（可选）- 留空表示不过滤，支持多个关键词，满足任意一个即可
  // 示例: ['星期一', '星期三', '第1-2节', '第11-12节']
  const GLOBAL_TIME_FILTER = [];

  // 全局教师过滤器（可选）- 留空表示不过滤，支持多个关键词，满足任意一个即可
  // 示例: ['张三', '张三', '讲师']
  const GLOBAL_TEACHER_FILTER = [];

  // ========== 全局状态管理 ==========
  let attemptCount = 0;
  let isRunning = false;
  let runGeneration = 0; // 停止或重新开始后作废旧的延时回调
  let sequentialCursor = 0; // 串行模式按轮次轮换课程，避免低优先级课程饿死
  let searchRotateIdx = 0;
  let lastSearchAt = 0;
  let currentSearchCourse = null;
  let lastSearchError = "";
  const diagnosisLog = [];
  const SEARCH_CYCLE_MS = 7000; // 搜索切换周期，每次只查询一门

  const recentLogs = new Map();
  let intervalId = null;
  let refreshInProgress = false; // 避免刷新分支在 attemptCount 未变化时被重复触发
  let refreshTimeoutId = null; // 刷新后延迟抢课的 timeout

  // 多课程状态管理
  let courseStates = new Map(); // 每门课程的状态: {courseCode: {attempts, failed, tried, conflicted, selecting, success}}
  let selectedCourses = new Set(); // 已成功选上的课程
  let activeCourses = new Set(); // 当前活跃的课程列表

  // 全局选课队列
  let selectingQueue = []; // 正在处理的选课任务队列
  let isProcessingQueue = false; // 是否正在处理队列

  // 定时开抢相关
  let scheduledTime = null; // 计划开抢时间
  let schedulerIntervalId = null; // 定时器ID
  let isScheduled = false; // 是否已设置定时

  // v0.4: one-way session latch; reset only by loading a new document.
  let sessionExpired = false;
  let sessionReason = "";
  const actionTimers = new Set();
  const ownedRequests = new Set();
  let actionDepth = 0;
  let sessionWatchId = null;
  let statusIntervalId = null;
  let sessionObserver = null;

  function expiredMessage(value) {
    const text = String(value || "").replace(/\s+/g, "");
    if (/未(?:失效|过期|退出)|尚未过期|不会退出|无需重新登录/.test(text)) return false;
    return /(?:登录|登陆|会话|session).{0,18}(?:失效|过期|超时|已退出)|(?:已|被|自动)退出(?:了)?(?:登录|登陆)|(?:请|需要|必须)(?:您)?重新(?:登录|登陆)|(?:长时间|长久|长期).{0,24}(?:未操作|无操作|没有操作).{0,24}(?:退出|登录|登陆)|session(?:has)?(?:expired|timeout|timedout)|please(?:log|sign)inagain/i.test(text);
  }
  function loginURL(value) {
    try {
      const url = new URL(value, location.href || location.origin + location.pathname);
      const trusted = url.origin === location.origin ||
        /^https:\/\/(?:sso|oauth|auth|ids)\.shu\.edu\.cn$/i.test(url.origin);
      return trusted && /\/(?:xtgl\/login[^/]*|login(?:\.[a-z]+)?|cas\/login|sso\/login|authserver\/login)(?:\/|$)/i.test(url.pathname);
    } catch (_) { return false; }
  }
  function sessionEndpoint(value) {
    try {
      const url = new URL(value, location.href || location.origin + location.pathname);
      return url.origin === location.origin && /^\/jwglxt\//i.test(url.pathname) &&
        !/\.(?:js|css|png|jpg|svg|woff2?|ico)$/i.test(url.pathname) && !loginURL(url.href);
    } catch (_) { return false; }
  }
  function visible(element) {
    if (!element || element.closest?.('#courseGrabberUI, #cg-tm-reopen')) return false;
    for (let el = element; el && el.nodeType === 1; el = el.parentElement) {
      const style = window.getComputedStyle(el);
      if (el.hidden || el.getAttribute('aria-hidden') === 'true' ||
          style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
    }
    return element.getClientRects().length > 0;
  }
  function loginDocument(doc, live = false) {
    // Inspect structure only: never read usernames, password values, cookies or request bodies.
    // The page can override Array.some, and form controls can shadow form methods.
    for (const form of doc.querySelectorAll('form')) {
      const password = Element.prototype.querySelector.call(form, 'input[type="password"]');
      if (!password || (live && (!visible(form) || !visible(password)))) continue;
      const action = Element.prototype.getAttribute.call(form, 'action') || '';
      if (loginURL(action) || /登录|登陆|sign\s*in|log\s*in/i.test(form.textContent || '')) return true;
    }
    return false;
  }
  function responseEvidence(value, contentType = '') {
    if (value && typeof value === 'object') {
      for (const key of ['msg', 'message', 'error', 'errorMessage', '提示信息']) {
        if (typeof value[key] === 'string' && expiredMessage(value[key])) return true;
      }
      return false;
    }
    if (typeof value !== 'string' || !value || value.length > 524288) return false;
    try { if (responseEvidence(JSON.parse(value))) return true; } catch (_) {}
    if (/html/i.test(contentType) || /^\s*(?:<!doctype|<html|<form)/i.test(value)) {
      const doc = new DOMParser().parseFromString(value, 'text/html');
      if (loginDocument(doc)) return true;
      const notices = doc.querySelectorAll('.modal, .bootbox, [role="dialog"], .alert, [role="alert"], .layui-layer-content, #alertModal, #errorMessage');
      for (const notice of notices) {
        if (expiredMessage(notice.textContent)) return true;
      }
      // Only explicit redirects to a recognized login endpoint; never execute returned scripts.
      const redirects = [...value.matchAll(/(?:location(?:\.href)?\s*=\s*|location\.(?:replace|assign)\(\s*|url\s*=\s*)["']([^"']+)["']/gi)];
      for (const match of redirects) {
        if (loginURL(match[1])) return true;
      }
      return false;
    }
    return /^(?:text\/plain)?(?:;.*)?$/i.test(contentType) && value.length < 500 && expiredMessage(value);
  }
  function enforceSessionUI() {
    if (!sessionExpired) return;
    for (const id of ['cg-start-btn', 'cg-schedule-btn', 'cg-stop-btn']) {
      const button = document.getElementById(id);
      if (button) button.disabled = true;
    }
    const timer = document.getElementById('cg-timer-display');
    if (timer) timer.style.display = 'none';
    const status = document.getElementById('cg-status-text');
    if (status) { status.textContent = '登录已失效，已停止；请人工重新登录并刷新'; status.className = ''; }
  }
  function expireSession(reason) {
    if (sessionExpired) return;
    sessionExpired = true;
    sessionReason = reason; // Fixed labels only; response content and URLs are never logged.
    stopGrabbing();
    if (schedulerIntervalId !== null) clearInterval(schedulerIntervalId);
    schedulerIntervalId = null; scheduledTime = null; isScheduled = false;
    for (const id of actionTimers) clearTimeout(id);
    actionTimers.clear();
    selectingQueue.length = 0; isProcessingQueue = false;
    for (const state of courseStates.values()) state.selecting = false;
    for (const request of ownedRequests) { try { request.abort(); } catch (_) {} }
    ownedRequests.clear();
    if (sessionWatchId !== null) clearInterval(sessionWatchId);
    if (statusIntervalId !== null) clearInterval(statusIntervalId);
    sessionObserver?.disconnect();
    log('登录已失效（' + reason + '）：已停止查询和选课、取消定时启动。请人工重新登录并刷新页面后手动开始。', 'error');
    enforceSessionUI();
  }
  function checkSession() {
    if (sessionExpired) return false;
    if (loginURL(location.href || location.pathname)) expireSession('页面转到登录入口');
    else if (loginDocument(document, true)) expireSession('页面出现登录表单');
    else {
      for (const frame of document.querySelectorAll('iframe')) {
        if (!visible(frame)) continue;
        try {
          if (loginURL(frame.getAttribute('src') || '') || loginURL(frame.contentWindow?.location.href || '') ||
              (frame.contentDocument && loginDocument(frame.contentDocument, true))) {
            expireSession('选课框架转到登录页面'); break;
          }
        } catch (_) {
          if (loginURL(frame.getAttribute('src') || '')) expireSession('选课框架转到登录入口');
        }
      }
      const notices = document.querySelectorAll('.modal, .bootbox, [role="dialog"], .alert, [role="alert"], .layui-layer, .layui-layer-content, .messager-body, #alertModal, #errorMessage');
      for (const notice of notices) {
        if (visible(notice) && expiredMessage(notice.innerText || notice.textContent)) {
          expireSession('可见弹窗提示会话过期或退出登录');
          break;
        }
      }
    }
    return !sessionExpired;
  }
  function actionAllowed(generation = runGeneration) {
    return checkSession() && isRunning && generation === runGeneration;
  }
  function cgLater(callback, delay) {
    const generation = runGeneration;
    const id = setTimeout(() => {
      actionTimers.delete(id);
      if (actionAllowed(generation)) callback();
    }, delay);
    actionTimers.add(id);
    return id;
  }
  function cgClick(element, requireRunning = true) {
    if (!checkSession() || (requireRunning && !isRunning)) return false;
    actionDepth++;
    try { element.click(); } finally { actionDepth--; }
    return checkSession() && (!requireRunning || isRunning);
  }
  function inspectNetwork(url, status, finalURL, value, type) {
    if (sessionExpired || !sessionEndpoint(url)) return;
    if (status === 401) expireSession('教务接口返回 401');
    else if (loginURL(finalURL)) expireSession('教务接口跳转到登录入口');
    else if (responseEvidence(value, type)) expireSession(status === 403 ? '教务接口返回 403 且提示登录失效' : '教务接口返回登录页或失效提示');
    // Bare 403, status 0, 429 and 5xx are not evidence of an expired session.
  }
  function installSessionGuard() {
    const proto = window.XMLHttpRequest?.prototype;
    if (proto) {
      const open = proto.open, send = proto.send;
      const metadata = new WeakMap();
      proto.open = function(method, url, ...rest) {
        metadata.set(this, {url: String(url)});
        return open.call(this, method, url, ...rest);
      };
      proto.send = function(...args) {
        const meta = metadata.get(this);
        const owned = actionDepth > 0 && meta && sessionEndpoint(meta.url);
        if (owned && !checkSession()) throw new DOMException('Session expired', 'AbortError');
        if (owned) ownedRequests.add(this);
        const inspect = () => {
          if (!meta || this.readyState < 2) return;
          try {
            const value = this.readyState === 4 ?
              (this.responseType === 'json' ? this.response :
               (!this.responseType || this.responseType === 'text') ? this.responseText : '') : '';
            inspectNetwork(meta.url, this.status, this.responseURL, value, this.getResponseHeader('Content-Type') || '');
          } catch (_) { /* Binary responses / unavailable headers are not login evidence. */ }
        };
        const cleanup = () => { ownedRequests.delete(this); this.removeEventListener('readystatechange', inspect); this.removeEventListener('loadend', cleanup); };
        this.addEventListener('readystatechange', inspect);
        this.addEventListener('loadend', cleanup);
        try { return send.apply(this, args); } catch (error) { cleanup(); throw error; }
      };
    }
    if (window.fetch) {
      const fetch = window.fetch;
      window.fetch = function(input, init) {
        const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
        const owned = actionDepth > 0 && sessionEndpoint(url);
        if (owned && !checkSession()) return Promise.reject(new DOMException('Session expired', 'AbortError'));
        const controller = owned ? new AbortController() : null;
        const signal = init?.signal || input?.signal;
        const abort = () => controller.abort();
        if (controller) {
          ownedRequests.add(controller);
          if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', abort, {once:true});
        }
        const cleanup = () => { ownedRequests.delete(controller); signal?.removeEventListener('abort', abort); };
        let pending;
        try { pending = fetch.call(this, input, controller ? {...init, signal:controller.signal} : init); }
        catch (error) { cleanup(); throw error; }
        return pending.then(async response => {
          try {
            inspectNetwork(url, response.status, response.url, '', '');
            if (!sessionExpired && sessionEndpoint(url)) {
              const type = response.headers.get('Content-Type') || '';
              if (/json|html|text\/plain/i.test(type)) {
                // Stream a clone with a strict cap; preserve the caller's response body.
                const reader = response.clone().body?.getReader();
                if (reader) {
                  const decoder = new TextDecoder(); let body = '', size = 0;
                  try {
                    while (!sessionExpired) {
                      let deadline;
                      const part = await Promise.race([reader.read(), new Promise((_, reject) => {
                        deadline = setTimeout(() => reject(new Error('Inspection timeout')), 1500);
                      })]).finally(() => clearTimeout(deadline));
                      if (part.done) { body += decoder.decode(); inspectNetwork(url, response.status, response.url, body, type); break; }
                      size += part.value.byteLength;
                      if (size > 524288) break;
                      body += decoder.decode(part.value, {stream:true});
                    }
                  } finally { reader.cancel().catch(() => {}); }
                }
              }
            }
          } catch (_) { /* Network/parse failures alone do not prove expiry. */ }
          finally { cleanup(); }
          return response;
        }, error => { cleanup(); throw error; });
      };
    }
    for (const name of ['alert', 'confirm']) {
      const original = window[name];
      if (typeof original === 'function') window[name] = function(message, ...args) {
        if (expiredMessage(message)) expireSession('系统原生弹窗提示登录失效');
        return original.call(this, message, ...args);
      };
    }
    if (typeof MutationObserver !== 'undefined') {
      sessionObserver = new MutationObserver(checkSession);
      sessionObserver.observe(document.documentElement, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['class','style','hidden','aria-hidden','action']});
    }
    window.addEventListener('popstate', checkSession);
    window.addEventListener('hashchange', checkSession);
    window.addEventListener('pagehide', () => expireSession('选课页面已离开，请刷新后重新使用'));
    sessionWatchId = setInterval(checkSession, 500);
    checkSession();
  }

  // ========== 工具函数 ==========

  /**
   * 安全的字符串分割与过滤函数
   * 使用安全的 filter 函数避免被页面污染
   * @param {string} input - 原始输入字符串
   * @param {RegExp} [separatorRegex=/[，,;；]+/] - 分隔符正则
   * @returns {string[]} - 过滤后的非空字符串数组
   */
  function safeParseFilterInput(input, separatorRegex = /[，,;；]+/) {
    if (!input || typeof input !== "string") {
      return [];
    }

    const raw = input.trim();
    if (!raw) {
      return [];
    }

    // 分割字符串
    const splitResult = raw.split(separatorRegex);

    // Trim 每个元素并过滤空字符串
    const trimmed = safeMap(splitResult, (item) => {
      try {
        return String(item).trim();
      } catch (e) {
        return String(item);
      }
    });

    // 过滤空字符串
    return safeFilter(trimmed, (v) => {
      try {
        const str = String(v);
        return str && str.length > 0;
      } catch (e) {
        return false;
      }
    });
  }

  /**
   * 判断输入是否为课程号
   * 正方课程号可能是纯数字，也可能是 2328A009 / CS102 这类字母数字混合格式。
   * @param {string} input - 用户输入
   * @returns {boolean} - 是否为课程号
   */
  function isCourseCode(input) {
    const value = String(input).trim();
    return /^[A-Za-z0-9_-]+$/.test(value) && /\d/.test(value);
  }

  /**
   * 从教学班名称中提取课程名称
   * 教学班名称格式：课程名称-0001
   * @param {string} jxbmc - 教学班名称
   * @returns {string} - 课程名称
   */
  function extractCourseNameFromJxbmc(jxbmc) {
    if (!jxbmc) return "";
    // 移除末尾的 -数字 部分
    const match = jxbmc.match(/^(.+)-\d+$/);
    return match ? match[1].trim() : jxbmc.trim();
  }

  function normalizedCourseName(value) {
    return String(value || "").replace(/\s+/g, "").toLowerCase();
  }

  function getCourseIdentity(head) {
    if (!head || !head.querySelector) return {code:"",name:""};
    const title = head.querySelector("span.kcmc");
    const raw = String(title?.textContent || "");
    const hidden = head.querySelector('input[name="kch_id"]');
    const match = raw.match(/[（(]\s*([A-Za-z0-9_-]+)\s*[）)]/);
    const code = String(hidden?.value || head.getAttribute?.("data-kch_id") || match?.[1] || "").trim();
    const anchor = title?.querySelector("a");
    const name = String(anchor?.textContent || raw.replace(/^[\s]*[（(][^（）()]+[）)]/, "").replace(/[-－]\s*\d+(?:\.\d+)?\s*学分.*$/,"")).trim();
    return {code, name};
  }

  function resolveExactCourseHeads(target) {
    const text = String(target || "").trim();
    const byCode = isCourseCode(text);
    const matches = [];
    const identities = [];
    const uniqueCodes = new Set();
    let missingCode = false;
    for (const head of document.querySelectorAll(".panel-heading.kc_head")) {
      const item = getCourseIdentity(head);
      const matchesTarget = byCode
        ? item.code.toUpperCase() === text.toUpperCase()
        : normalizedCourseName(item.name) === normalizedCourseName(text);
      if (!matchesTarget) continue;
      matches.push(head);
      identities.push(item);
      if (item.code) uniqueCodes.add(item.code);
      else missingCode = true;
    }
    const ambiguous = !byCode && (uniqueCodes.size > 1 ||
      (matches.length > 1 && missingCode));
    return {matches:ambiguous ? [] : matches, ambiguous, identities,
      reason:ambiguous ? "课程名称对应多个不同课程号，请输入完整课程号" :
       matches.length ? "精确匹配成功" : "当前页面没有精确匹配的课程卡片"};
  }

  function isCourseHeadMatching(head, courseCodeOrName) {
    const target=String(courseCodeOrName || "").trim();
    const identity=getCourseIdentity(head);
    return isCourseCode(target) ?
      identity.code.toUpperCase() === target.toUpperCase() :
      normalizedCourseName(identity.name) === normalizedCourseName(target);
  }

  function findMatchingCourseHeads(courseCodeOrName) {
    return resolveExactCourseHeads(courseCodeOrName).matches;
  }

  function getCourseSectionFromHead(head) {
    return (
      head.closest(".panel") ||
      head.closest(".panel-info") ||
      head.closest(".panel-default") ||
      head.parentElement
    );
  }

  function getTeachingRowsInCourseSection(head) {
    // 优先限定到当前课程的独立 panel，绝不遍历整个页面的表格。
    const panel = head.closest?.(".panel");
    if (panel) {
      const panelHeads = panel.querySelectorAll(".panel-heading.kc_head");
      const singleCourse = panelHeads.length === 1 && panelHeads[0] === head;
      const rows = [];
      for (const row of panel.querySelectorAll("table tbody tr, table tr.body_tr")) {
        if (row.closest(".panel") === panel || singleCourse) rows.push(row);
      }
      return rows;
    }
    // 部分版本 DOM 不含 .panel 时，限于课程标题后的详情兄弟节点。
    const rows=[];
    let next=head.nextElementSibling;
    while (next && !next.matches?.(".panel-heading.kc_head, .panel")) {
      for (const row of next.querySelectorAll?.("table tbody tr, table tr.body_tr") || []) rows.push(row);
      next=next.nextElementSibling;
    }
    return rows;
  }

  const openedTargetHeads = new WeakSet();
  function expandCourseByCode(target) {
    if (!checkSession()) return false;
    const result=resolveExactCourseHeads(target);
    if (result.ambiguous) {
      log(result.reason,"error",target);
      return false;
    }
    let opened=0;
    for(const head of result.matches) {
      const rows=getTeachingRowsInCourseSection(head);
      const isVisible=safeSome(rows, row => row.getClientRects?.().length > 0);
      if (isVisible || openedTargetHeads.has(head)) continue;
      openedTargetHeads.add(head);
      if (!cgClick(head, false)) return false;
      opened++;
    }
    return opened>0;
  }

  function forceExpandTargetCourses() {
    const targets = new Set([...activeCourses,
      ...TARGET_COURSES.map(c=>typeof c==="string"?c:c.code)]);
    for (const code of targets) expandCourseByCode(code);
  }

  function forceExpandTargetCoursesAggressive() {
    // 旧版本三次连续点击展开头部，会把已经展开的课程折叠回去。
    forceExpandTargetCourses();
  }

  // 彩色日志函数
  function log(message, type = "info", courseCode = null) {
    // 相同的普通日志短期内只打印一次，减少控制台刷屏。
    if (type === "info" || type === "warning") {
      const key = [type, courseCode || "", message].join("|");
      const now = Date.now();
      if (now - (recentLogs.get(key) || 0) < 12000) return;
      recentLogs.set(key, now);
      if (recentLogs.size > 300) recentLogs.clear();
    }
    const timestamp = new Date().toLocaleTimeString();
    const courseTag = courseCode ? `[${courseCode}]` : "";
    const prefix = `[抢课脚本 ${timestamp}]${courseTag}`;

    const entry = "[" + timestamp + "]" + courseTag + "[" + type + "] " + message;
    diagnosisLog.push(entry);
    if (diagnosisLog.length > 300) diagnosisLog.shift();
    if (document.getElementById("cg-log-area")) {
      addUILog(type, courseTag + " " + String(message));
    }
    switch (type) {
      case "success":
        console.log(
          `%c${prefix} ✅ ${message}`,
          "color: #00ff00; font-weight: bold;",
        );
        break;
      case "error":
        console.log(
          `%c${prefix} ❌ ${message}`,
          "color: #ff0000; font-weight: bold;",
        );
        break;
      case "warning":
        console.log(
          `%c${prefix} ⚠️ ${message}`,
          "color: #ffa500; font-weight: bold;",
        );
        break;
      case "info":
        console.log(`%c${prefix} ℹ️ ${message}`, "color: #0099ff;");
        break;
    }
  }

  // 初始化课程状态
  function initCourseState(courseCode) {
    if (!courseStates.has(courseCode)) {
      courseStates.set(courseCode, {
        attempts: 0,
        failed: 0,
        tried: new Set(),
        conflicted: new Set(),
        selecting: false,
        success: false,
        lastAttempt: 0,
      });
    }
    return courseStates.get(courseCode);
  }

  // 获取课程状态
  function getCourseState(courseCode) {
    return courseStates.get(courseCode) || initCourseState(courseCode);
  }

  // 检查是否所有课程都已完成（成功或失败）
  function allCoursesCompleted() {
    for (let courseCode of activeCourses) {
      const state = getCourseState(courseCode);
      if (!state.success && state.failed < MAX_FAILED_ATTEMPTS) {
        return false;
      }
    }
    return true;
  }

  // 同类关键词满足任一，不同类型同时满足。
  // 例如 星期一,星期三,第1-2节 => (星期一 OR 星期三) AND 第1-2节
  function matchesTimeFilter(timeInfo, timeFilter) {
    if (!timeFilter || timeFilter.length === 0) return true;
    if (!timeInfo || timeInfo === "未知时间") return false;
    const groups = { day: [], period: [], week: [], misc: [] };
    for (const raw of timeFilter) {
      const keyword = String(raw || "").trim();
      if (!keyword) continue;
      if (/^星期[一二三四五六日天]$/.test(keyword)) groups.day.push(keyword);
      else if (/^第?\d+\s*[-~－—]\s*\d+节$/.test(keyword)) groups.period.push(keyword);
      else if (keyword.includes("周")) groups.week.push(keyword);
      else groups.misc.push(keyword);
    }
    return Object.values(groups).every(items =>
      items.length === 0 || safeSome(items, keyword => timeInfo.includes(keyword))
    );
  }

  // 教师模糊匹配函数
  function matchesTeacherFilter(teacher, teacherFilter) {
    // 如果没有配置过滤器，返回true（不过滤）
    if (!teacherFilter || teacherFilter.length === 0) {
      return true;
    }

    // 如果教师信息为空，返回false
    if (!teacher || teacher === "未知教师") {
      return false;
    }

    // 检查是否匹配任意一个教师关键词
    for (let keyword of teacherFilter) {
      if (teacher.includes(keyword)) {
        return true;
      }
    }

    return false;
  }

  // 检查教学班是否匹配过滤条件
  function matchesFilters(teachingClass, courseCode) {
    // 获取该课程的配置
    const courseConfig = TARGET_COURSES.find((c) => c.code === courseCode);

    // 获取时间和教师过滤器（优先使用课程特定配置，否则使用全局配置）
    const timeFilter =
      (courseConfig && courseConfig.timeFilter) || GLOBAL_TIME_FILTER;
    const teacherFilter =
      (courseConfig && courseConfig.teacherFilter) || GLOBAL_TEACHER_FILTER;

    // 检查时间过滤
    const timeMatch = matchesTimeFilter(
      teachingClass.info.timeInfo,
      timeFilter,
    );
    if (!timeMatch) {
      return { match: false, reason: "时间不匹配过滤条件" };
    }

    // 检查教师过滤
    const teacherMatch = matchesTeacherFilter(
      teachingClass.info.teacher,
      teacherFilter,
    );
    if (!teacherMatch) {
      return { match: false, reason: "教师不匹配过滤条件" };
    }

    return { match: true, reason: "通过过滤" };
  }

  /**
   * 检查教学班行是否匹配目标课程（支持课程号和课程名称）
   * @param {HTMLElement} row - 教学班行元素
   * @param {string} targetCourseCodeOrName - 课程号或课程名称
   * @returns {boolean} - 是否匹配
   */
  function isRowMatchingCourse(row, targetCourseCodeOrName) {
    const input=String(targetCourseCodeOrName || "").trim();
    const courseId=String(row.querySelector?.("td.kch_id")?.textContent || "").trim();
    if (isCourseCode(input)) return !!courseId && courseId.toUpperCase()===input.toUpperCase();
    const text=String(row.querySelector?.("td.jxbmc")?.textContent || "").trim();
    return !!text && normalizedCourseName(extractCourseNameFromJxbmc(text))===normalizedCourseName(input);
  }

  function findAllTeachingClasses(targetCourseCodeOrName) {
    const result=resolveExactCourseHeads(targetCourseCodeOrName);
    if (result.ambiguous) {
      log(result.reason,"error",targetCourseCodeOrName);
      return [];
    }
    const classes=[], seen=new Set();
    for (const head of result.matches) {
      const heading=getCourseIdentity(head);
      const scopedRows=getTeachingRowsInCourseSection(head);
      for (const row of scopedRows) {
        if (!row || seen.has(row)) continue;
        if (typeof row.getClientRects === "function" && row.getClientRects().length===0) continue;
        const info=extractTeachingClassInfo(row);
        if (!info || !info.id) continue;
        // 明确排除相邻课程的教学班，即使页面把多张表嵌到同一个区域。
        const ownName=extractCourseNameFromJxbmc(info.className || "");
        if (ownName && !["未知教学班","解析失败"].includes(ownName) &&
            normalizedCourseName(ownName)!==normalizedCourseName(heading.name)) continue;
        seen.add(row);
        classes.push({
          row, info, courseCode:targetCourseCodeOrName,
          courseHead:head, exactCourseCode:heading.code,
          exactCourseName:heading.name
        });
      }
    }
    log("精确匹配 "+result.matches.length+" 张课程卡片、"+classes.length+" 个教学班","info",targetCourseCodeOrName);
    return classes;
  }

  // 查找所有目标课程的教学班
  function findAllCoursesTeachingClasses() {
    const allClasses = new Map(); // courseCode -> teachingClasses[]

    for (let courseCode of activeCourses) {
      const classes = findAllTeachingClasses(courseCode);
      if (classes.length > 0) {
        allClasses.set(courseCode, classes);
      }
    }

    return allClasses;
  }

  const DROP_BUTTON_EXCLUDED_TEXTS = ["取消退选", "已退选", "不可退选"];

  function isElementClickable(element) {
    if (!element) {
      return false;
    }

    const tagName = element.tagName;
    return (
      tagName === "BUTTON" ||
      tagName === "A" ||
      (tagName === "INPUT" && element.getAttribute("type") === "button") ||
      Boolean(element.onclick) ||
      Boolean(element.getAttribute("onclick"))
    );
  }

  function findClickableElementByText(root, targetText, excludedTexts = []) {
    if (!root) {
      return null;
    }

    const elements = root.querySelectorAll("*");
    const candidates = [];
    for (let element of elements) {
      const elementText = (element.textContent || "").trim();
      if (!elementText.includes(targetText)) {
        continue;
      }

      if (safeSome(excludedTexts, (text) => elementText.includes(text))) {
        continue;
      }

      if (isElementClickable(element)) {
        let depth = 0;
        let current = element.parentElement;
        while (current && current !== root) {
          depth++;
          current = current.parentElement;
        }

        candidates.push({
          element,
          exact: elementText === targetText,
          depth,
          textLength: elementText.length,
          nativeControl:
            element.tagName === "BUTTON" ||
            element.tagName === "A" ||
            (element.tagName === "INPUT" &&
              element.getAttribute("type") === "button"),
        });
      }
    }

    candidates.sort((a, b) => {
      if (a.exact !== b.exact) return a.exact ? -1 : 1;
      if (a.depth !== b.depth) return b.depth - a.depth;
      if (a.nativeControl !== b.nativeControl)
        return a.nativeControl ? -1 : 1;
      return a.textLength - b.textLength;
    });

    return candidates[0]?.element || null;
  }

  function findSelectedCourseRows(courseCodeOrName, root = document) {
    const rows = [];
    const seenRows = new Set();
    const input = String(courseCodeOrName).trim();
    const isCode = isCourseCode(input);

    const addRowsFromSection = (section) => {
      if (!section) {
        return;
      }

      const rowCandidates = section.querySelectorAll(
        "li.list-group-item, table tbody tr, tr",
      );
      for (let row of rowCandidates) {
        if (seenRows.has(row)) {
          continue;
        }

        const dropButton = findClickableElementByText(
          row,
          "退选",
          DROP_BUTTON_EXCLUDED_TEXTS,
        );
        const rowText = row.textContent || "";
        if (!dropButton && !rowText.includes("退选")) {
          continue;
        }

        seenRows.add(row);
        rows.push({
          row: row,
          button: dropButton,
          courseCode: courseCodeOrName,
        });
      }
    };

    const matchesSelectedCourseSection = (section) => {
      const sectionId = section.id || "";
      const courseCodeInput = section.querySelector('input[name="right_kchid"]');
      const sectionCourseCode = courseCodeInput
        ? String(courseCodeInput.value).trim()
        : "";
      const headingText = section.querySelector("h6")?.textContent || "";

      if (isCode) {
        return (
          sectionCourseCode === input ||
          sectionId === `right_${input}` ||
          sectionId === `right_ul_${input}` ||
          headingText.includes(`(${input})`)
        );
      }

      return headingText.includes(input);
    };

    const selectedSections = root.querySelectorAll(
      '.outer_xkxx_list, [id^="right_"]',
    );
    for (let section of selectedSections) {
      if (matchesSelectedCourseSection(section)) {
        addRowsFromSection(section);
      }
    }

    const rightCourseInputs = root.querySelectorAll('input[name="right_kchid"]');
    for (let courseInput of rightCourseInputs) {
      const sectionCourseCode = String(courseInput.value).trim();
      if (isCode && sectionCourseCode !== input) {
        continue;
      }

      const section =
        courseInput.closest(".outer_xkxx_list") ||
        courseInput.closest("ul") ||
        courseInput.parentElement;
      const headingText = section?.querySelector("h6")?.textContent || "";
      if (!isCode && !headingText.includes(input)) {
        continue;
      }

      addRowsFromSection(section);
    }

    return rows;
  }

  function isTeachingClassMatchingIdentifier(teachingClass, courseIdentifier) {
    if (!teachingClass || !teachingClass.row) {
      return false;
    }

    const input = String(courseIdentifier).trim();
    if (!input) {
      return false;
    }

    if (isCourseCode(input)) {
      const kchIdCell = teachingClass.row.querySelector("td.kch_id");
      if (kchIdCell) {
        return kchIdCell.textContent.trim() === input;
      }

      const classCourseCode = String(teachingClass.courseCode || "").trim();
      return classCourseCode === input;
    }

    const className = teachingClass.info?.className || "";
    const courseName = extractCourseNameFromJxbmc(className);
    if (
      courseName &&
      (courseName === input ||
        courseName.includes(input) ||
        input.includes(courseName))
    ) {
      return true;
    }

    const rowText = teachingClass.row.textContent || "";
    return rowText.includes(input);
  }

  // 提取教学班信息
  function extractTeachingClassInfo(row) {
    try {
      let className = "";
      let teacher = "";
      let capacity = "";
      let timeInfo = "";

      // 记录原始文本用于调试
      const fullText = row.textContent || row.innerText || "";

      // 优先使用表格特定类名提取信息（更准确）
      // .jxbmc - 教学班名称
      const jxbmcEl = row.querySelector(".jxbmc, td.jxbmc");
      if (jxbmcEl) {
        className = jxbmcEl.textContent.trim();
      }

      // .jsxmzc - 上课教师（格式：【教师名】职称）
      const jsxmzcEl = row.querySelector(".jsxmzc, td.jsxmzc");
      if (jsxmzcEl) {
        teacher = jsxmzcEl.textContent.trim();
      }

      // .sksj - 上课时间
      const sksjEl = row.querySelector(".sksj, td.sksj");
      if (sksjEl) {
        timeInfo = sksjEl.textContent.trim();
      }

      // .rsxx - 已选/容量（格式：【36/50】）
      const rsxxEl = row.querySelector(".rsxx, td.rsxx");
      if (rsxxEl) {
        capacity = rsxxEl.textContent.trim();
      }

      // 如果通过类名没找到，回退到遍历所有单元格
      if (!className || !teacher || !capacity || !timeInfo) {
        const cells = row.querySelectorAll("td");
        for (let cell of cells) {
          const text = cell.textContent.trim();

          // 提取教学班名称（如：工程化学-0001）
          if (!className && text.includes("-") && text.match(/\d{4}/)) {
            className = text;
          }

          // 提取教师信息
          if (!teacher && text.includes("【") && text.includes("】")) {
            teacher = text;
          }

          // 提取容量信息 - 只选择数字/数字格式
          if (!capacity && text.match(/\d+\/\d+/)) {
            capacity = text;
          }

          // 提取时间信息
          if (
            !timeInfo &&
            (text.includes("星期") ||
              text.includes("第") ||
              text.includes("节"))
          ) {
            timeInfo = text;
          }
        }
      }

      // 如果仍未找到基本信息，尝试从整个行文本中提取
      if (!className || !teacher || !capacity) {
        // 尝试提取教学班名称
        if (!className) {
          const classMatch = fullText.match(/([^-\s]+[-]\d{4})/);
          if (classMatch) {
            className = classMatch[1];
          }
        }

        // 尝试提取教师
        if (!teacher) {
          const teacherMatch = fullText.match(/【([^】]+)】/);
          if (teacherMatch) {
            teacher = `【${teacherMatch[1]}】`;
          }
        }

        // 尝试提取容量
        if (!capacity) {
          const capacityMatch = fullText.match(/(\d+\/\d+|已满)/);
          if (capacityMatch) {
            capacity = capacityMatch[1];
          }
        }

        // 尝试提取时间
        if (!timeInfo) {
          const timeMatch = fullText.match(/(星期[一二三四五六日][^星期]*)/g);
          if (timeMatch) {
            timeInfo = timeMatch.join(" ");
          }
        }
      }

      // 更宽松的信息检查 - 只要有按钮就认为是有效的教学班
      const hasButton =
        row.querySelector('button, a, input[type="button"]') !== null;

      // 生成唯一ID（优先使用 jxb_id）
      const jxbIdEl = row.querySelector(".jxb_id, div.jxb_id");
      const jxbId = jxbIdEl ? jxbIdEl.textContent.trim() : "";
      const uniqueId =
        jxbId ||
        className ||
        teacher ||
        capacity ||
        fullText.substring(0, 20) ||
        `row_${Date.now()}_${Math.random()}`;

      const result = {
        className: className || "未知教学班",
        teacher: teacher || "未知教师",
        capacity: capacity || "未知容量",
        timeInfo: timeInfo || "未知时间",
        id: `${uniqueId}_${teacher || "unknown"}`,
        jxbId: jxbId, // 保存教学班ID，可能用于后续操作
        hasButton: hasButton,
        rawText: fullText.substring(0, 200), // 保留原始文本用于调试
      };

      return result;
    } catch (error) {
      // 返回默认信息而不是null
      return {
        className: "解析失败",
        teacher: "未知教师",
        capacity: "未知容量",
        timeInfo: "未知时间",
        id: `error_${Date.now()}_${Math.random()}`,
        jxbId: "",
        hasButton: false,
        rawText: (row.textContent || "").substring(0, 200),
      };
    }
  }

  function exactSelectButton(row) {
    if (!row) return null;
    for (const element of row.querySelectorAll('a, button, input[type="button"]')) {
      const action=String(element.textContent || element.value || "").replace(/\s+/g,"");
      if (action==="选课" && !element.disabled) return element;
    }
    return null;
  }

  function describeTeachingClass(tc, target) {
    const rowText=String(tc.row?.textContent || "");
    if (rowText.includes("退选")) return "已选";
    if (rowText.includes("禁选")) return "禁选";
    if (!exactSelectButton(tc.row)) return "没有可用的选课按钮";
    const filter=matchesFilters(tc,target);
    if (!filter.match) return filter.reason;
    if (!checkTeachingClassCapacity(tc)) {
      const capacity=String(tc.info?.capacity || "");
      if (/已满/.test(rowText) || /(\d+)\s*\/\s*(\d+)/.test(capacity)) return "满员或容量无余量";
      return "容量未加载或无法确认";
    }
    return "可能可选（待服务器确认）";
  }

  // 保守的容量判断：未知/0容量/已满/未就绪均不得点击。
  function checkTeachingClassCapacity(teachingClass) {
    try {
      if (!teachingClass || !teachingClass.row || !teachingClass.info) return false;
      const row = teachingClass.row;
      if (row.isConnected === false) return false;
      if (!teachingClass.info.className ||
          ["未知教学班", "解析失败"].includes(teachingClass.info.className)) return false;
      const fullElement = row.querySelector(".full, td.full");
      if (fullElement) {
        const style = window.getComputedStyle(fullElement);
        if (style.display !== "none" && style.visibility !== "hidden") return false;
      }
      const capacityText = String(teachingClass.info.capacity || "");
      const match = capacityText.match(/(\d+)\s*\/\s*(\d+)/);
      if (!match) return false;
      const enrolled = Number(match[1]), maximum = Number(match[2]);
      if (!Number.isFinite(enrolled) || !Number.isFinite(maximum) ||
          maximum <= 0 || enrolled < 0 || enrolled >= maximum) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  // 检查是否出现时间冲突警告
  function checkTimeConflictWarning() {
    const terms = ["上课时间与其他教学班有冲突", "时间冲突", "时间有冲突"];
    try {
      const notices = document.querySelectorAll(
        '.modal, .bootbox, .alert, [role="dialog"], [role="alert"]'
      );
      for (const notice of notices) {
        const style = window.getComputedStyle(notice);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const txt = notice.textContent || "";
        if (safeSome(terms, term => txt.includes(term))) return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }


  function dropCourse(courseCode) {
    if (!ALLOW_AUTOMATIC_DROP || !actionAllowed()) return Promise.resolve(false);
    return new Promise((resolve) => {
      try {
        log(`🔄 开始退选课程: ${courseCode}`, "info", courseCode);

        const selectedCourseRows = findSelectedCourseRows(courseCode);
        if (!isCourseCode(courseCode) && selectedCourseRows.length > 1) {
          log(
            `替换课程 ${courseCode} 匹配到多个已选课程，已放弃退选；请改用课程号避免误退`,
            "warning",
            courseCode,
          );
          resolve(false);
          return;
        }

        let dropClass =
          selectedCourseRows.find((selectedRow) => selectedRow.button) || null;

        if (dropClass) {
          log(`已在已选课程列表中找到课程 ${courseCode}`, "info", courseCode);
        } else {
          if (selectedCourseRows.length > 0) {
            log(
              `已选课程列表中找到 ${courseCode}，但未找到可点击的退选按钮，尝试回退查找教学班`,
              "warning",
              courseCode,
            );
          }

          // 回退：部分页面会把已选课程同时保留在左侧课程卡片中
          const teachingClasses = findAllTeachingClasses(courseCode);

          if (teachingClasses.length === 0) {
            log(`未找到课程 ${courseCode} 的教学班`, "warning", courseCode);
            resolve(false);
            return;
          }

          // 查找包含"退选"按钮的教学班
          const dropCandidates = [];
          for (let tc of teachingClasses) {
            if (!isTeachingClassMatchingIdentifier(tc, courseCode)) {
              continue;
            }

            const dropButton = findClickableElementByText(
              tc.row,
              "退选",
              DROP_BUTTON_EXCLUDED_TEXTS,
            );
            if (dropButton) {
              dropCandidates.push({
                ...tc,
                button: dropButton,
              });
            }
          }

          if (dropCandidates.length === 0) {
            log(
              `未匹配替换课程 ${courseCode} 的可退选教学班`,
              "warning",
              courseCode,
            );
            resolve(false);
            return;
          }

          if (!isCourseCode(courseCode) && dropCandidates.length > 1) {
            log(
              `替换课程 ${courseCode} 匹配到多个可退选教学班，已放弃退选；请改用课程号避免误退`,
              "warning",
              courseCode,
            );
            resolve(false);
            return;
          }

          dropClass = dropCandidates[0] || null;
        }

        if (!dropClass) {
          log(`课程 ${courseCode} 未找到可退选的教学班`, "warning", courseCode);
          resolve(false);
          return;
        }

        // 查找退选按钮
        const row = dropClass.row;
        let dropButton =
          dropClass.button ||
          findClickableElementByText(row, "退选", DROP_BUTTON_EXCLUDED_TEXTS);

        if (!dropButton) {
          log(`未找到课程 ${courseCode} 的退选按钮`, "warning", courseCode);
          resolve(false);
          return;
        }

        log(`找到退选按钮，正在点击...`, "info", courseCode);
        if (!cgClick(dropButton)) return false;

        // 等待模态框出现并确认退选
        cgLater(() => {
          log(`等待退选确认模态框...`, "info", courseCode);

          // 多种方式查找模态框中的确定按钮
          let confirmButton = null;

          // 方法1: 查找模态框内的确定按钮（优先）
          const modals = document.querySelectorAll(
            '.modal, .bootbox, [role="dialog"]',
          );
          for (let modal of modals) {
            // 检查模态框是否包含退选相关文本
            const modalText = modal.textContent || "";
            if (modalText.includes("退选") || modalText.includes("你是否")) {
              // 在这个模态框内查找确定按钮
              const buttons = modal.querySelectorAll(
                'button, input[type="button"], a',
              );
              for (let btn of buttons) {
                const btnText = btn.textContent.trim();
                const btnId = btn.id || "";
                const btnHandler = btn.getAttribute("data-bb-handler") || "";

                // 匹配确定按钮的多种特征
                if (
                  btnText.includes("确定") ||
                  btnText.includes("确认") ||
                  btnText.includes("OK") ||
                  btnId === "btn_ok" ||
                  btnHandler === "ok" ||
                  btnHandler === "confirm"
                ) {
                  confirmButton = btn;
                  log(
                    `✅ 找到模态框确定按钮 (${btnText || btnId})`,
                    "info",
                    courseCode,
                  );
                  break;
                }
              }
              if (confirmButton) break;
            }
          }

          // 方法2: 直接查找带有特定ID的确定按钮
          if (!confirmButton) {
            confirmButton = document.querySelector(
              '#btn_ok, button[data-bb-handler="ok"], button[data-bb-handler="confirm"]',
            );
            if (confirmButton) {
              log(`✅ 通过ID找到确定按钮`, "info", courseCode);
            }
          }

          // 方法3: 查找所有可见的确定按钮（最后备选）
          if (!confirmButton) {
            const allButtons = document.querySelectorAll(
              'button, input[type="button"], a.btn',
            );
            for (let btn of allButtons) {
              const text = btn.textContent.trim();
              // 检查按钮是否可见
              const style = window.getComputedStyle(btn);
              const isVisible =
                style.display !== "none" &&
                style.visibility !== "hidden" &&
                btn.offsetParent !== null;

              if (
                isVisible &&
                (text === "确定" || text === "确  定" || text.includes("确定"))
              ) {
                confirmButton = btn;
                log(`✅ 找到可见的确定按钮`, "info", courseCode);
                break;
              }
            }
          }

          if (confirmButton) {
            log(`正在点击确定按钮...`, "info", courseCode);
            if (!cgClick(confirmButton)) return false;

            // 等待退选操作完成
            cgLater(() => {
              log(`✅ 已确认退选课程 ${courseCode}`, "success", courseCode);
              resolve(true);
            }, 1500);
          } else {
            log(`❌ 未找到退选确认按钮`, "error", courseCode);
            resolve(false);
          }
        }, 800); // 增加等待时间，确保模态框完全加载
      } catch (error) {
        log(`退选课程失败: ${error.message}`, "error", courseCode);
        resolve(false);
      }
    });
  }

  // 尝试选择教学班
  function selectTeachingClass(teachingClass) {
    if (!actionAllowed()) return false;
    if (!teachingClass || !teachingClass.row) return false;

    const courseCode = teachingClass.courseCode;
    const classId = teachingClass.info.id;
    const state = getCourseState(courseCode);
    const generation = runGeneration;
    if (!teachingClass.courseHead ||
        !isCourseHeadMatching(teachingClass.courseHead, courseCode) ||
        !getTeachingRowsInCourseSection(teachingClass.courseHead).includes(teachingClass.row)) {
      log("课程卡片或教学班已变化，禁止跨课程点击","error",courseCode);
      return false;
    }
    if (describeTeachingClass(teachingClass,courseCode)!=="可能可选（待服务器确认）") {
      log("教学班状态不满足提交条件，已跳过","warning",courseCode);
      return false;
    }

    // 检查是否已经因时间冲突被跳过
    if (state.conflicted.has(classId)) {
      log(
        `教学班 ${teachingClass.info.className} 已知时间冲突，跳过`,
        "warning",
        courseCode,
      );
      return false;
    }

    try {
      log(
        `尝试选择教学班: ${teachingClass.info.className} (${teachingClass.info.teacher})`,
        "info",
        courseCode,
      );
      log(`时间: ${teachingClass.info.timeInfo}`, "info", courseCode);
      log(`容量: ${teachingClass.info.capacity}`, "info", courseCode);

      // 标记正在选课
      state.selecting = true;

      // 查找该行中真正的选课按钮或链接
      const row = teachingClass.row;
      const rowText = row.textContent || "";

      // 只接受教学班行内文字严格等于“选课”的操作按钮。
      const selectElement=exactSelectButton(row);

      // 禁止按任意可点击元素兜底，防止把退选/查看等按钮当作选课。
      if (selectElement) {
        log("找到选课元素，正在点击...", "info", courseCode);

        // 记录已尝试的教学班
        state.tried.add(classId);

        // 点击选课元素
        if (!cgClick(selectElement)) return false;

        // 等待并检查结果
        cgLater(() => {
          if (!actionAllowed(generation)) {
            state.selecting = false;
            return;
          }
          // 首先检查是否有时间冲突警告
          if (checkTimeConflictWarning()) {
            log(
              `🛑 教学班 ${teachingClass.info.className} 时间冲突！`,
              "error",
              courseCode,
            );

            // 记录冲突的教学班
            state.conflicted.add(classId);

            // 尝试关闭警告弹窗
            const cancelButtons = document.querySelectorAll(
              '.modal button, .bootbox button, [role="dialog"] button, .alert button, [role="alert"] button',
            );
            for (let btn of cancelButtons) {
              const text = btn.textContent.trim();
              if (
                text.includes("取消") ||
                text.includes("关闭") ||
                text.includes("确定")
              ) {
                if (!cgClick(btn)) return false;
                log("已关闭时间冲突警告弹窗", "info", courseCode);
                break;
              }
            }

            log(`继续尝试其他教学班...`, "info", courseCode);
            state.selecting = false;
            return;
          }

          // 如果没有时间冲突，查找并点击确认按钮
          const confirmButtons = document.querySelectorAll(
            '.modal.show button, .modal.in button, .bootbox button, [role="dialog"] button',
          );
          if (confirmButtons.length === 0) {
            log("未检测到可确认的选课对话框；未点击页面其他按钮，请人工核对", "warning", courseCode);
            state.selecting = false;
            return;
          }
          let confirmedButtonClicked = false;
          for (let btn of confirmButtons) {
            const modal = btn.closest('.modal, .bootbox, [role="dialog"]');
            if (!modal) continue;
            const modalStyle = window.getComputedStyle(modal);
            if (modalStyle.display === "none" || modalStyle.visibility === "hidden") continue;
            const text = btn.textContent.trim();
            if (
              text.includes("确定") ||
              text.includes("确认") ||
              text.includes("提交") ||
              text.includes("OK")
            ) {
              confirmedButtonClicked = true;
              if (!cgClick(btn)) return false;
              log("已点击确认按钮", "info", courseCode);

              // 点击确认后再次检查是否出现时间冲突警告
              cgLater(() => {
          if (!actionAllowed(generation)) {
            state.selecting = false;
            return;
          }
                if (checkTimeConflictWarning()) {
                  log(
                    `🛑 确认后检测到时间冲突: ${teachingClass.info.className}`,
                    "error",
                    courseCode,
                  );
                  state.conflicted.add(classId);

                  // 关闭冲突警告
                  const closeButtons = document.querySelectorAll(
                    '.modal button, .bootbox button, [role="dialog"] button, .alert button, [role="alert"] button',
                  );
                  for (let closeBtn of closeButtons) {
                    const closeText = closeBtn.textContent.trim();
                    if (
                      closeText.includes("确定") ||
                      closeText.includes("取消") ||
                      closeText.includes("关闭")
                    ) {
                      if (!cgClick(closeBtn)) return false;
                      break;
                    }
                  }
                  state.selecting = false;
                } else {
                  // 等待更长时间再验证是否真正选课成功
                  cgLater(() => {
          if (!actionAllowed(generation)) {
            state.selecting = false;
            return;
          }
                    // 重新查找教学班，验证是否真的选上了
                    const updatedClasses = findAllTeachingClasses(courseCode);
                    let reallySelected = false;

                    for (let updatedClass of updatedClasses) {
                      if (
                        updatedClass.info.className ===
                        teachingClass.info.className
                      ) {
                        const updatedRowText = updatedClass.row
                          ? updatedClass.row.textContent
                          : "";
                        if (updatedRowText.includes("退选")) {
                          reallySelected = true;
                          break;
                        }
                      }
                    }

                    if (reallySelected) {
                      // 真正选课成功，重置失败计数器
                      state.failed = 0;
                      state.success = true;
                      selectedCourses.add(courseCode);
                      activeCourses.delete(courseCode); // 从活跃列表中移除

                      log(
                        `🎊 确认选课成功: ${teachingClass.info.className}！`,
                        "success",
                        courseCode,
                      );

                      // 显示成功通知
                      try {
                        if (
                          window.Notification &&
                          Notification.permission === "granted"
                        ) {
                          new Notification("抢课成功！", {
                            body: `成功选择: ${courseCode} - ${teachingClass.info.className}`,
                            icon: "/favicon.ico",
                          });
                        }

                        // 检查是否所有课程都已完成
                        if (activeCourses.size === 0) {
                          alert(
                            `🎉 所有课程抢课完成！\n成功课程: ${Array.from(selectedCourses).join(", ")}`,
                          );
                          stopGrabbing();
                        }
                      } catch (e) {
                        // 忽略通知错误
                      }
                    } else {
                      // 实际上没有选课成功，增加重试计数
                      state.failed++;
                      log(
                        `⚠️ 选课请求已发送但未确认成功 (失败次数: ${state.failed}/${MAX_FAILED_ATTEMPTS})`,
                        "warning",
                        courseCode,
                      );

                      if (state.failed >= MAX_FAILED_ATTEMPTS) {
                        log(
                          `❌ 课程 ${courseCode} 连续失败 ${MAX_FAILED_ATTEMPTS} 次，停止该课程抢课`,
                          "error",
                          courseCode,
                        );
                        activeCourses.delete(courseCode);

                        // 检查是否所有课程都已完成
                        if (
                          activeCourses.size === 0 &&
                          selectedCourses.size === 0
                        ) {
                          alert(
                            `抢课脚本已停止\n原因: 所有课程都无法选课成功\n建议: 检查网络连接或手动刷新页面后重试`,
                          );
                          stopGrabbing();
                        }
                      }
                    }
                    state.selecting = false;
                  }, 3000); // 等待3秒再验证
                }
              }, 1000);

              break;
            }
          }
          if (!confirmedButtonClicked) {
            log("选课确认弹窗没有可安全点击的确认按钮；请人工核对", "warning", courseCode);
            state.selecting = false;
          }
        }, 500);

        return true;
      } else {
        log("未找到可点击的选课元素", "warning", courseCode);
        state.selecting = false;
        return false;
      }
    } catch (error) {
      log(`选择教学班失败: ${error.message}`, "error", courseCode);
      state.selecting = false;
      return false;
    }
  }

  // 必须找到教务系统课程搜索框，并完成输入后才能查询。
  // input[name=searchInput] 来自用户此前的上海大学专用版本。
  function findCourseSearchControls() {
    const selectors = [
      'input[name="searchInput"]', '#searchInput',
      '#searchBox input[type="search"]', '#searchBox input[type="text"]',
      'input[name="kch"]', 'input[name="kcmc"]',
      'input[placeholder*="课程号"]', 'input[placeholder*="课程名"]'
    ];
    let input=null;
    for (const selector of selectors) {
      const el=document.querySelector(selector);
      if (el && !el.disabled && !el.readOnly &&
          !el.closest("#courseGrabberUI") &&
          !["hidden","password"].includes((el.type || "").toLowerCase())) {
        input=el; break;
      }
    }
    let button=document.querySelector('button[name="query"]');
    if (button && (button.disabled || button.closest("#courseGrabberUI"))) button=null;
    if (!button) {
      const candidates=document.querySelectorAll(
        'button, input[type="button"], input[type="submit"]'
      );
      for (const el of candidates) {
        if (el.disabled || el.closest("#courseGrabberUI")) continue;
        const title=String(el.textContent || el.value || "").replace(/\s+/g,"").trim();
        if (title==="查询" || title==="搜索" || title==="检索") {
          button=el; break;
        }
      }
    }
    return {input,button};
  }

  function getSearchDiagnostics() {
    const c=findCourseSearchControls();
    const data={
      hasCourseInput:!!c.input, inputName:c.input?.name || "",
      inputId:c.input?.id || "", inputValue:c.input?.value || "",
      hasQueryButton:!!c.button,
      currentSearchCourse, lastSearchError,
      targets:TARGET_COURSES.map(c=>typeof c==="string"?c:c.code)
    };
    console.table(data);
    return data;
  }

  function refreshCourseList() {
    if (!actionAllowed()) return false;
    try {
      if (Date.now()-lastSearchAt<1800) return false;
      if (safeSome(Array.from(courseStates.values()), st=>st.selecting)) return false;
      const courses=Array.from(activeCourses).sort((a,b)=>{
        const x=TARGET_COURSES.find(c=>c.code===a);
        const y=TARGET_COURSES.find(c=>c.code===b);
        return (x?.priority || 999)-(y?.priority || 999);
      });
      if (!courses.length) return false;
      const controls=findCourseSearchControls();
      if (!controls.input || !controls.button) {
        lastSearchError="找不到教务系统课程搜索框或查询按钮，禁止空查询";
        log(lastSearchError,"error");
        return false;
      }
      const code=String(courses[searchRotateIdx % courses.length]).trim();
      const input=controls.input;
      const proto=input.tagName==="TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter=Object.getOwnPropertyDescriptor(proto,"value")?.set;
      if (setter) setter.call(input,code);
      else input.value=code;
      input.dispatchEvent(new Event("input",{bubbles:true}));
      input.dispatchEvent(new Event("change",{bubbles:true}));
      if (String(input.value).trim()!==code) {
        lastSearchError="课程号未写入搜索框，已取消查询";
        log(lastSearchError,"error",code);
        return false;
      }
      if (!cgClick(controls.button)) return false;
      searchRotateIdx++;
      currentSearchCourse=code;
      lastSearchAt=Date.now();
      lastSearchError="";
      log("已输入课程号 "+code+" 并点击查询（"+((searchRotateIdx-1)%courses.length+1)+"/"+courses.length+"）","success",code);
      return true;
    } catch(e) {
      lastSearchError="查询操作异常："+String(e?.message || e);
      log(lastSearchError,"error");
      return false;
    }
  }

  // 单个课程抢课逻辑
  function attemptGrabSingleCourse(courseCode) {
    if (!actionAllowed()) return false;
    const state = getCourseState(courseCode);

    // 检查是否正在选课
    if (state.selecting) {
      return;
    }

    // 检查是否已成功
    if (state.success) {
      return;
    }

    // 检查是否达到最大失败次数
    if (state.failed >= MAX_FAILED_ATTEMPTS) {
      return;
    }

    state.attempts++;

    // 查找所有教学班
    const teachingClasses = findAllTeachingClasses(courseCode);
    const resolved=resolveExactCourseHeads(courseCode);
    if (resolved.ambiguous) {
      log(resolved.reason+"；已从运行队列移除以避免误选","error",courseCode);
      activeCourses.delete(courseCode);
      return;
    }
    if (teachingClasses.length === 0) {
      log("未找到教学班，尝试重新展开课程", "warning", courseCode);
      // 无论有无过滤条件，只展开当前精确匹配的目标课程。
      expandCourseByCode(courseCode);
      return;
    }

    // 每轮先检查所有精确课程的教学班，避免找到第一条后直接退出而忽略其他状态。
    for (const tc of teachingClasses) {
      log("逐班检查 | "+tc.exactCourseCode+" | "+tc.info.className+
          " | "+tc.info.teacher+" | "+tc.info.capacity+
          " | "+describeTeachingClass(tc,courseCode),"info",courseCode);
    }

    // 设置标志：是否有时间不冲突但人数已满的教学班
    let hasNonConflictedFullClass = false;

    // 逐个尝试所有教学班
    for (let tc of teachingClasses) {
      // 确保教学班信息完整
      if (!tc || !tc.info || !tc.info.id) {
        continue;
      }

      const classId = tc.info.id;

      // 检查是否已经因时间冲突被标记
      if (state.conflicted.has(classId)) {
        log("教学班 "+tc.info.className+": 已标记时间冲突","warning",courseCode);
        continue;
      }

      // 检查是否已经尝试过
      if (state.tried.has(classId)) {
        log("教学班 "+tc.info.className+": 请求结果等待/已尝试","info",courseCode);
        continue;
      }
      const eligibility=describeTeachingClass(tc,courseCode);
      if (eligibility!=="可能可选（待服务器确认）") {
        log("教学班 "+tc.info.className+": "+eligibility,"info",courseCode);
        continue;
      }

      // 检查是否有选课按钮（排除退选按钮）
      const rowText = tc.row ? tc.row.textContent : "";
      if (rowText.includes("退选")) {
        continue;
      }

      if (!exactSelectButton(tc.row)) {
        log("教学班 "+tc.info.className+": 没有精确的选课按钮","info",courseCode);
        continue;
      }

      // ========== 应用过滤器 ==========
      const filterResult = matchesFilters(tc, courseCode);

      // 调试日志：显示过滤器配置和匹配结果
      const courseConfig = TARGET_COURSES.find((c) => c.code === courseCode);
      if (
        courseConfig &&
        (courseConfig.timeFilter || courseConfig.teacherFilter)
      ) {
        log(`🔍 过滤器检查 - 教学班: ${tc.info.className}`, "info", courseCode);
        if (courseConfig.timeFilter) {
          log(
            `   时间过滤器: [${courseConfig.timeFilter.join(", ")}]`,
            "info",
            courseCode,
          );
          log(`   教学班时间: ${tc.info.timeInfo}`, "info", courseCode);
        }
        if (courseConfig.teacherFilter) {
          log(
            `   教师过滤器: [${courseConfig.teacherFilter.join(", ")}]`,
            "info",
            courseCode,
          );
          log(`   教学班教师: ${tc.info.teacher}`, "info", courseCode);
        }
        log(
          `   匹配结果: ${filterResult.match ? "✅通过" : "❌" + filterResult.reason}`,
          "info",
          courseCode,
        );
      }

      if (!filterResult.match) {
        // 不满足过滤条件，跳过此教学班
        log(
          `⏭️ 跳过教学班 ${tc.info.className}: ${filterResult.reason}`,
          "info",
          courseCode,
        );
        log(
          `   教师: ${tc.info.teacher}, 时间: ${tc.info.timeInfo}`,
          "info",
          courseCode,
        );
        continue;
      }

      // 检查容量
      const hasCapacity = checkTeachingClassCapacity(tc);

      if (hasCapacity) {
        // 有余量，检查是否需要先退选其他课程
        log(
          `🎯 发现有余量的教学班: ${tc.info.className}`,
          "success",
          courseCode,
        );
        log(`📚 教师: ${tc.info.teacher}`, "info", courseCode);
        log(`⏰ 时间: ${tc.info.timeInfo}`, "info", courseCode);
        log(`👥 容量: ${tc.info.capacity}`, "info", courseCode);

        // 获取课程配置
        const courseConfig = TARGET_COURSES.find((c) => c.code === courseCode);

        // 如果配置了替换课程，先执行退选
        if (courseConfig && courseConfig.replaceCode) {
          log(
            `🔄 检测到需要替换课程 ${courseConfig.replaceCode}，立即执行退选...`,
            "warning",
            courseCode,
          );
          addUILog &&
            addUILog(
              "warning",
              `[${courseCode}] 🔄 发现空位！开始退选 ${courseConfig.replaceCode}`,
            );

          // 异步执行退选，然后选课
          const generation = runGeneration;
          dropCourse(courseConfig.replaceCode).then((dropSuccess) => {
            if (!actionAllowed(generation)) return;
            if (dropSuccess) {
              log(
                `✅ 退选成功，立即选择新课程 ${courseCode}`,
                "success",
                courseCode,
              );
              addUILog &&
                addUILog("success", `[${courseCode}] ✅ 退选成功，开始抢课...`);

              // 等待页面更新后立即选课
              cgLater(() => {
                selectTeachingClass(tc);
              }, 1500);
            } else {
              log(`❌ 退选失败，放弃本次选课`, "error", courseCode);
              addUILog &&
                addUILog("error", `[${courseCode}] ❌ 退选失败，等待下次机会`);
              state.selecting = false;
            }
          });
          return; // 等待异步退选完成
        } else {
          // 没有配置替换课程，直接选课
          const selectResult = selectTeachingClass(tc);
          if (selectResult) {
            return; // 尝试选课后等待结果
          }
        }
      } else {
        hasNonConflictedFullClass = true;
        log("教学班 "+tc.info.className+": "+describeTeachingClass(tc,courseCode),"info",courseCode);
      }
    }

    // 检查是否所有教学班都时间冲突
    if (
      !hasNonConflictedFullClass &&
      state.conflicted.size > 0 &&
      state.conflicted.size === teachingClasses.length
    ) {
      log("🛑 所有教学班都存在时间冲突，停止该课程抢课！", "error", courseCode);
      activeCourses.delete(courseCode);

      if (activeCourses.size === 0) {
        alert(
          `⚠️ 时间冲突警告\n\n课程 ${courseCode} 的所有教学班都与您已选课程时间冲突。\n冲突的教学班数量: ${state.conflicted.size}\n\n请手动检查课程表并解决时间冲突问题。`,
        );
        stopGrabbing();
      }
      return;
    }

    // 重置已尝试列表，继续轮询
    if (state.attempts % 10 === 0 && state.tried.size > 0) {
      state.tried.clear();
      log(`已重置尝试列表，继续监控`, "info", courseCode);
    }
  }

  // 主抢课逻辑（多课程并发版）
  function attemptGrabCourse() {
    if (!actionAllowed()) return false;
    attemptCount++;

    if (attemptCount > MAX_ATTEMPTS) {
      log(`已达到最大尝试次数 ${MAX_ATTEMPTS}，停止抢课`, "warning");
      stopGrabbing();
      return;
    }

    if (activeCourses.size === 0) {
      log("所有课程已完成", "success");
      stopGrabbing();
      return;
    }

    log(`第 ${attemptCount} 次尝试抢课 (活跃课程: ${activeCourses.size})`);

    // 按优先级排序课程
    const sortedCourses = Array.from(activeCourses).sort((a, b) => {
      const courseA = TARGET_COURSES.find((c) => c.code === a);
      const courseB = TARGET_COURSES.find((c) => c.code === b);
      const priorityA = courseA ? courseA.priority : 999;
      const priorityB = courseB ? courseB.priority : 999;
      return priorityA - priorityB;
    });

    // 并发模式：同时尝试所有课程
    if (CONCURRENT_ENABLED) {
      for (let courseCode of sortedCourses) {
        attemptGrabSingleCourse(courseCode);
      }
    } else {
      // 串行轮换：一次最多处理一门，且不让第一门满员课长期挡住其他课。
      const readyCourses = safeFilter(sortedCourses, code => !getCourseState(code).selecting);
      if (readyCourses.length) {
        const index = sequentialCursor % readyCourses.length;
        sequentialCursor++;
        attemptGrabSingleCourse(readyCourses[index]);
      }
    }
  }

  // 开始抢课
  function startGrabbing(customCourses = null) {
    if (!checkSession()) { enforceSessionUI(); return; }
    if (isRunning) {
      log("抢课脚本已在运行中！", "warning");
      return;
    }

    // 使用自定义课程或默认课程
    const coursesToGrab = customCourses || TARGET_COURSES;

    if (!coursesToGrab || coursesToGrab.length === 0) {
      log("❌ 未配置目标课程！请先配置 TARGET_COURSES 或传入课程列表", "error");
      alert(
        '请先配置目标课程！\n\n在脚本中修改 TARGET_COURSES 数组，或使用：\ncourseGrabber.start([{code: "课程号", priority: 1}])',
      );
      return;
    }

    if (!ALLOW_AUTOMATIC_DROP &&
        safeSome(coursesToGrab, c => typeof c === "object" && c && c.replaceCode)) {
      log("安全保护：检测到替换课程配置，默认禁用自动退选；请删除替换课程配置后重试", "error");
      alert("安全保护：当前实验版默认禁止自动退选已有课程。请删除替换课程配置后重新开始。");
      return;
    }

    // 请求通知权限
    if (window.Notification && Notification.permission === "default") {
      Notification.requestPermission();
    }

    isRunning = true;
    runGeneration++;
    sequentialCursor = 0;
    attemptCount = 0;
    refreshInProgress = false;
    if (refreshTimeoutId) {
      clearTimeout(refreshTimeoutId);
      refreshTimeoutId = null;
    }

    // 初始化课程状态
    courseStates.clear();
    selectedCourses.clear();
    activeCourses.clear();

    for (let course of coursesToGrab) {
      const courseCode = typeof course === "string" ? course : course.code;
      activeCourses.add(courseCode);
      initCourseState(courseCode);
    }

    // 自动判断是否需要展开功能（用于时间/教师过滤）
    // 如果没有任何过滤器配置，则无需展开课程详情
    const needsFiltering = (() => {
      // 检查全局过滤器
      if (GLOBAL_TIME_FILTER.length > 0 || GLOBAL_TEACHER_FILTER.length > 0) {
        return true;
      }
      // 检查每门课程的单独过滤器
      for (let course of coursesToGrab) {
        if (typeof course === "object") {
          if (
            (course.timeFilter && course.timeFilter.length > 0) ||
            (course.teacherFilter && course.teacherFilter.length > 0)
          ) {
            return true;
          }
        }
      }
      return false;
    })();

    // 根据是否需要过滤自动设置 click2expend_enabled
    if (!needsFiltering) {
      click2expend_enabled = false;
      log("📌 未检测到时间/教师过滤器配置，已自动禁用课程展开功能", "info");
    } else {
      click2expend_enabled = true;
      log("📌 检测到过滤器配置，已自动启用课程展开功能", "info");
    }

    log(`🚀 开始监控 ${activeCourses.size} 门课程`, "success");
    log(`📋 课程列表: ${Array.from(activeCourses).join(", ")}`, "info");
    log(`⏱️ 检查间隔: ${CHECK_INTERVAL / 1000} 秒`, "info");
    log(`🎯 最大尝试次数: ${MAX_ATTEMPTS}`, "info");
    log(`⚡ 并发模式: ${CONCURRENT_ENABLED ? "启用" : "禁用"}`, "info");

    // 显示过滤器配置
    if (GLOBAL_TIME_FILTER.length > 0) {
      log(`🔍 全局时间过滤: ${GLOBAL_TIME_FILTER.join(", ")}`, "info");
    }
    if (GLOBAL_TEACHER_FILTER.length > 0) {
      log(`🔍 全局教师过滤: ${GLOBAL_TEACHER_FILTER.join(", ")}`, "info");
    }

    // 显示每门课程的特定过滤器
    for (let course of coursesToGrab) {
      if (typeof course === "object") {
        if (course.timeFilter && course.timeFilter.length > 0) {
          log(
            `🔍 [${course.code}] 时间过滤: ${course.timeFilter.join(", ")}`,
            "info",
            course.code,
          );
        }
        if (course.teacherFilter && course.teacherFilter.length > 0) {
          log(
            `🔍 [${course.code}] 教师过滤: ${course.teacherFilter.join(", ")}`,
            "info",
            course.code,
          );
        }
      }
    }

    // 首次查询：先输入第一门课程号，再点击查询。
    searchRotateIdx=0;
    lastSearchAt=0;
    currentSearchCourse=null;
    lastSearchError="";
    const generation=runGeneration;
    if (!refreshCourseList()) {
      log("查询初始化失败，已停止；运行 grab.searchDiagnostics() 查看原因","error");
      stopGrabbing();
      return;
    }
    if (!actionAllowed(generation)) return;
    refreshInProgress=true;
    refreshTimeoutId=cgLater(()=>{
      if (!actionAllowed(generation)) return;
      refreshInProgress=false;
      refreshTimeoutId=null;
      attemptGrabCourse();
    },1300);
    intervalId=setInterval(()=>{
      if (!actionAllowed(generation) || refreshInProgress) return;
      if (Date.now()-lastSearchAt>=SEARCH_CYCLE_MS &&
          !safeSome(Array.from(courseStates.values()), st=>st.selecting)) {
        if (!refreshCourseList()) {
          if (lastSearchError) {
            log("课程搜索失败，停止运行以免空转","error");
            stopGrabbing();
          }
          return;
        }
        refreshInProgress=true;
        refreshTimeoutId=cgLater(()=>{
          if (!actionAllowed(generation)) return;
          refreshInProgress=false;
          refreshTimeoutId=null;
          attemptGrabCourse();
        },1300);
      } else {
        attemptGrabCourse();
      }
    },CHECK_INTERVAL);
  }

  // 停止抢课
  function stopGrabbing() {
    isRunning = false;
    for (const id of actionTimers) clearTimeout(id);
    actionTimers.clear();
    selectingQueue.length = 0;
    isProcessingQueue = false;
    for (const state of courseStates.values()) state.selecting = false;
    runGeneration++;
    refreshInProgress = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (refreshTimeoutId) {
      clearTimeout(refreshTimeoutId);
      refreshTimeoutId = null;
    }

    log("⏹️ 抢课脚本已停止", "warning");
    const startBtn=document.getElementById("cg-start-btn");
    const stopBtn=document.getElementById("cg-stop-btn");
    if (startBtn) startBtn.disabled=sessionExpired;
    if (stopBtn) stopBtn.disabled=true;
  }

  // 获取状态
  function getStatus() {
    const status = {
      isRunning: isRunning,
      sessionExpired, sessionReason, isScheduled,
      pendingActions: actionTimers.size,
      attemptCount: attemptCount,
      activeCourses: Array.from(activeCourses),
      selectedCourses: Array.from(selectedCourses),
      checkInterval: CHECK_INTERVAL,
      maxAttempts: MAX_ATTEMPTS,
      concurrentMode: CONCURRENT_ENABLED,
    };

    console.log(
      "%c========== 抢课状态 ==========",
      "color: #00ffff; font-weight: bold; font-size: 16px;",
    );
    console.table(status);

    // 显示每门课程的详细状态
    log("--- 课程详细状态 ---", "info");
    for (let [courseCode, state] of courseStates) {
      log(`课程: ${courseCode}`, "info");
      log(`  尝试次数: ${state.attempts}`, "info");
      log(`  失败次数: ${state.failed}/${MAX_FAILED_ATTEMPTS}`, "info");
      log(`  已尝试教学班: ${state.tried.size}个`, "info");
      log(`  时间冲突教学班: ${state.conflicted.size}个`, "info");
      log(`  正在选课: ${state.selecting ? "是" : "否"}`, "info");
      log(
        `  选课成功: ${state.success ? "是" : "否"}`,
        state.success ? "success" : "info",
      );
    }

    return {
      status,
      courseStates: Array.from(courseStates.entries()).map(([code, state]) => ({
        courseCode: code,
        attempts: state.attempts,
        failed: state.failed,
        triedCount: state.tried.size,
        conflictedCount: state.conflicted.size,
        selecting: state.selecting,
        success: state.success,
      })),
    };
  }

  // 添加单门课程到监控列表
  function addCourse(courseCode, priority = 999) {
    if (activeCourses.has(courseCode)) {
      log(`课程 ${courseCode} 已在监控列表中`, "warning");
      return false;
    }

    activeCourses.add(courseCode);
    initCourseState(courseCode);
    TARGET_COURSES.push({ code: courseCode, priority: priority });

    log(`✅ 已添加课程 ${courseCode} 到监控列表`, "success");
    return true;
  }

  // 移除课程
  function removeCourse(courseCode) {
    if (!activeCourses.has(courseCode)) {
      log(`课程 ${courseCode} 不在监控列表中`, "warning");
      return false;
    }

    activeCourses.delete(courseCode);
    courseStates.delete(courseCode);

    const index = TARGET_COURSES.findIndex((c) => c.code === courseCode);
    if (index !== -1) {
      TARGET_COURSES.splice(index, 1);
    }

    log(`🗑️ 已从监控列表中移除课程 ${courseCode}`, "warning");
    return true;
  }

  // 只读预检：不触发任何选课、退选或列表刷新。
  function inspectCourse(target) {
    const resolution=resolveExactCourseHeads(target);
    const classes=findAllTeachingClasses(target);
    const entries=classes.map(tc=>({
      courseCode:tc.exactCourseCode,
      courseName:tc.exactCourseName,
      className:tc.info.className,
      teacher:tc.info.teacher,
      time:tc.info.timeInfo,
      capacity:tc.info.capacity,
      status:describeTeachingClass(tc,target)
    }));
    if(resolution.ambiguous) log(target+": "+resolution.reason,"error",target);
    else if(!resolution.matches.length) log(target+": 当前查询结果中没有精确同名/同号的课程","warning",target);
    else if(!entries.length) log(target+": 已找到精确课程卡片，但教学班详情未就绪或未展开","warning",target);
    else for(const entry of entries) log(entry.className+": "+entry.status,"info",target);
    console.table(entries);
    return {target,matchedCards:resolution.matches.length,
      ambiguous:resolution.ambiguous,reason:resolution.reason,classes:entries};
  }

  function previewCourses() {
    const summaries=[];
    const configs=TARGET_COURSES.map(c=>typeof c==="string"?c:c.code);
    for (const target of configs) {
      const details=inspectCourse(target);
      summaries.push({target,matchedCards:details.matchedCards,
        classes:details.classes.length,available:safeFilter(details.classes, x=>x.status.startsWith("可能可选")).length,
        note:details.reason});
    }
    console.table(summaries);
    return summaries;
  }

  // 暴露全局控制接口
  window.grab = {
    // 开始抢课 - 可以传入自定义课程列表
    // 示例: grab.start([{code: 'CS101', priority: 1}, {code: 'CS102', priority: 2}])
    start: startGrabbing,

    // 停止抢课
    stop: stopGrabbing,

    // 查看状态
    status: getStatus,
    preview: previewCourses,
    inspectCourse: inspectCourse,
    expandCourse: expandCourseByCode,
    searchDiagnostics: getSearchDiagnostics,
    exportLogs: () => diagnosisLog.join("\n"),
    exportCourses: () => JSON.stringify(TARGET_COURSES, null, 2),

    // 添加课程
    // 示例: grab.addCourse('CS103', 1)
    addCourse: addCourse,

    // 移除课程
    // 示例: grab.removeCourse('CS103')
    removeCourse: removeCourse,

    // 调试信息
    debug: (courseCode = null) => {
      log("=== 调试信息 ===", "info");

      // 如果指定了课程，只调试该课程
      const coursesToDebug = courseCode
        ? [courseCode]
        : Array.from(activeCourses);

      if (coursesToDebug.length === 0) {
        log("没有活跃的课程", "warning");
        return null;
      }

      const debugInfo = [];

      for (let code of coursesToDebug) {
        log(`\n--- 课程: ${code} ---`, "info");
        const classes = findAllTeachingClasses(code);
        log(`找到 ${classes.length} 个教学班`, "info");

        const state = getCourseState(code);

        classes.forEach((tc, index) => {
          const rowText = tc.row ? tc.row.textContent : "";

          // 查找所有数字/数字格式
          const allCapacityMatches = rowText.match(/\d+\/\d+/g) || [];

          // 查找选课元素
          let selectElement = null;
          let selectElementInfo = "无选课元素";

          if (tc.row) {
            const allElements = tc.row.querySelectorAll("*");
            for (let element of allElements) {
              const elementText = element.textContent.trim();
              if (elementText === "选课" || elementText.includes("选课")) {
                if (!elementText.includes("退选")) {
                  selectElement = element;
                  selectElementInfo = `${element.tagName}(${elementText})`;
                  break;
                }
              }
            }

            // 如果没找到选课元素，列出所有可点击元素
            if (!selectElement) {
              const clickableElements = tc.row.querySelectorAll(
                'button, a, input[type="button"], [onclick]',
              );
              const clickableInfo = Array.from(clickableElements)
                .map((el) => `${el.tagName}(${el.textContent.trim()})`)
                .join(", ");
              selectElementInfo = `可点击元素: ${clickableInfo || "无"}`;
            }
          }

          // 检查选课/退选状态
          const isSelectAvailable = rowText.includes("选课");
          const isDropAvailable = rowText.includes("退选");

          log(`教学班 ${index + 1}:`, "info", code);
          log(`  名称: ${tc.info.className}`, "info", code);
          log(`  教师: ${tc.info.teacher}`, "info", code);
          log(`  容量: ${tc.info.capacity}`, "info", code);
          log(
            `  所有容量信息: [${allCapacityMatches.join(", ")}]`,
            "info",
            code,
          );
          log(`  时间: ${tc.info.timeInfo}`, "info", code);
          log(`  选课元素: ${selectElementInfo}`, "info", code);
          log(`  行包含选课: ${isSelectAvailable}`, "info", code);
          log(`  行包含退选: ${isDropAvailable}`, "info", code);
          log(`  ID: ${tc.info.id}`, "info", code);
          log(`  有余量: ${checkTeachingClassCapacity(tc)}`, "info", code);
          log(`  已尝试: ${state.tried.has(tc.info.id)}`, "info", code);
          log(`  时间冲突: ${state.conflicted.has(tc.info.id)}`, "info", code);

          // 检查过滤器匹配
          const filterResult = matchesFilters(tc, code);
          log(
            `  过滤器: ${filterResult.match ? "✅通过" : "❌" + filterResult.reason}`,
            "info",
            code,
          );
          log(
            `  可选择: ${isSelectAvailable && !isDropAvailable && checkTeachingClassCapacity(tc) && !state.conflicted.has(tc.info.id) && filterResult.match}`,
            "info",
            code,
          );

          debugInfo.push({
            courseCode: code,
            index: index + 1,
            className: tc.info.className,
            teacher: tc.info.teacher,
            capacity: tc.info.capacity,
            timeInfo: tc.info.timeInfo,
            hasCapacity: checkTeachingClassCapacity(tc),
            tried: state.tried.has(tc.info.id),
            conflicted: state.conflicted.has(tc.info.id),
            filterMatch: filterResult.match,
            filterReason: filterResult.reason,
            canSelect:
              isSelectAvailable &&
              !isDropAvailable &&
              checkTeachingClassCapacity(tc) &&
              !state.conflicted.has(tc.info.id) &&
              filterResult.match,
          });
        });
      }

      return debugInfo;
    },

    // 定时开抢
    schedule: (timeString) => {
      const targetTime = new Date(timeString);
      if (isNaN(targetTime.getTime())) {
        log('❌ 时间格式错误！请使用如: "2025-12-19 14:00:00"', "error");
        return false;
      }
      setScheduledStart(targetTime);
      return true;
    },

    cancelSchedule: () => {
      cancelScheduledStart();
    },

    // 配置管理
    config: {
      getCourses: () => TARGET_COURSES,
      setCourses: (courses) => {
        TARGET_COURSES.length = 0;
        TARGET_COURSES.push(...courses);
        cgSaveLocalCourses();
        if (document.getElementById("cg-course-list")) updateCourseList();
        log("✅ 已更新课程配置", "success");
      },
      getInterval: () => CHECK_INTERVAL,
      getConcurrentMode: () => CONCURRENT_ENABLED,
      getGlobalTimeFilter: () => GLOBAL_TIME_FILTER,
      getGlobalTeacherFilter: () => GLOBAL_TEACHER_FILTER,
      // 显示过滤器信息
      showFilters: () => {
        console.log(
          "%c=== 过滤器配置 ===",
          "color: #00ffff; font-weight: bold; font-size: 16px;",
        );
        console.log("%c全局时间过滤:", "color: #ffaa00; font-weight: bold;");
        if (GLOBAL_TIME_FILTER.length > 0) {
          console.log("  " + GLOBAL_TIME_FILTER.join(", "));
        } else {
          console.log("  未配置（不过滤）");
        }
        console.log("%c全局教师过滤:", "color: #ffaa00; font-weight: bold;");
        if (GLOBAL_TEACHER_FILTER.length > 0) {
          console.log("  " + GLOBAL_TEACHER_FILTER.join(", "));
        } else {
          console.log("  未配置（不过滤）");
        }
        console.log("%c课程特定过滤:", "color: #ffaa00; font-weight: bold;");
        TARGET_COURSES.forEach((course) => {
          console.log(`  ${course.code}:`);
          if (course.timeFilter) {
            console.log(`    时间: ${course.timeFilter.join(", ")}`);
          }
          if (course.teacherFilter) {
            console.log(`    教师: ${course.teacherFilter.join(", ")}`);
          }
          if (!course.timeFilter && !course.teacherFilter) {
            console.log(`    无特定过滤`);
          }
        });
      },
    },
  };

  // 显示脚本信息
  console.log(
    "%c🎓 自动抢课脚本已加载 - 多课程并发版",
    "color: #ff6b35; font-size: 18px; font-weight: bold;",
  );
  console.log(
    "%c✨ 新特性: 支持多门课程同时抢课！",
    "color: #00ff00; font-size: 16px; font-weight: bold;",
  );
  console.log(
    "%c📚 目标课程数: " + TARGET_COURSES.length,
    "color: #4ecdc4; font-size: 14px; font-weight: bold;",
  );
  console.log(
    "%c⚡ 使用方法:",
    "color: #45b7d1; font-size: 14px; font-weight: bold;",
  );
  console.log("  grab.start()  - 🚀 开始抢课（使用配置的课程）");
  console.log(
    '  grab.start([{code:"CS101", priority:1}])  - 🚀 使用自定义课程列表',
  );
  console.log("  grab.stop()   - ⏹️ 停止抢课");
  console.log("  grab.preview() - 只读检查课程加载与人数");
  console.log("  grab.exportCourses() - 导出当前课程配置 JSON");
  console.log("  grab.status() - 📊 查看状态");
  console.log("  grab.debug()  - 🔍 调试所有课程");
  console.log('  grab.debug("CS101")  - 🔍 调试指定课程');
  console.log('  grab.addCourse("CS101", 1)  - ➕ 添加课程到监控列表');
  console.log('  grab.removeCourse("CS101")  - ➖ 移除课程');
  console.log(
    "%c⚠️ 提醒: 确保您在正确的选课页面且已登录！",
    "color: #ffa500; font-weight: bold;",
  );
  console.log("%c🛡️ 智能保护:", "color: #ff69b4; font-weight: bold;");
  console.log("  • 多课程并发抢课（可配置）");
  console.log("  • 优先级控制（数字越小优先级越高）");
  console.log("  • 自动识别同一课程的多个教学班");
  console.log("  • 时间冲突时自动尝试其他教学班");
  console.log("  • 独立跟踪每门课程的状态");
  console.log("  • 自动处理选课成功和失败");
  console.log("%c📋 配置示例:", "color: #9370db; font-weight: bold;");
  console.log("  在脚本顶部修改 TARGET_COURSES:");
  console.log("  const TARGET_COURSES = [");
  console.log('    { code: "23286514", priority: 1 },  // 使用课程号');
  console.log('    { code: "机器学习", priority: 1 },  // 使用课程名称');
  console.log(
    '    { code: "CS102", priority: 2, timeFilter: ["星期一", "第1-2节"] },  // 只选星期一或1-2节的课',
  );
  console.log(
    '    { code: "CS103", priority: 3, teacherFilter: ["张三", "讲师"] }  // 只选张三或讲师的课',
  );
  console.log("  ];");
  console.log(
    "%c🆕 新功能: 支持课程号和课程名称两种输入方式！",
    "color: #00ff00; font-weight: bold;",
  );
  console.log("%c🔍 过滤器功能:", "color: #ff1493; font-weight: bold;");
  console.log("  • timeFilter - 时间过滤（支持星期、节次等关键词）");
  console.log("  • teacherFilter - 教师过滤（支持教师姓名、职称等关键词）");
  console.log("  • grab.config.showFilters() - 查看当前过滤器配置");
  console.log(
    "%c💡 提示: 并发模式已" + (CONCURRENT_ENABLED ? "启用" : "禁用"),
    "color: #00ffff; font-weight: bold;",
  );

  // 如果配置了过滤器，显示提示
  if (GLOBAL_TIME_FILTER.length > 0 || GLOBAL_TEACHER_FILTER.length > 0) {
    console.log("%c⚠️ 已启用全局过滤器:", "color: #ffa500; font-weight: bold;");
    if (GLOBAL_TIME_FILTER.length > 0) {
      console.log("  时间: " + GLOBAL_TIME_FILTER.join(", "));
    }
    if (GLOBAL_TEACHER_FILTER.length > 0) {
      console.log("  教师: " + GLOBAL_TEACHER_FILTER.join(", "));
    }
  }

  // ========== UI界面 ==========
  // 创建UI控制面板
  function createUI() {
    // 检查是否已存在UI
    if (document.getElementById("courseGrabberUI")) {
      return;
    }

    // 创建样式
    const style = document.createElement("style");
    style.textContent = `
            #courseGrabberUI {
                --cg-ink: #071a2d;
                --cg-surface: #0c243a;
                --cg-surface-raised: #112e47;
                --cg-surface-quiet: #0a2034;
                --cg-border: #2a4b66;
                --cg-text: #f5f2e9;
                --cg-muted: #a8b8c6;
                --cg-success: #42d6a4;
                --cg-warning: #f3b64d;
                --cg-danger: #e75d64;
                --cg-focus: #8ad9ff;
                position: fixed;
                top: 20px;
                right: 20px;
                width: min(440px, calc(100vw - 32px));
                max-height: min(90vh, 760px);
                background: var(--cg-ink);
                border: 1px solid var(--cg-border);
                border-radius: 18px;
                box-shadow: 0 24px 70px rgba(4, 15, 27, 0.42), 0 2px 0 rgba(255, 255, 255, 0.05) inset;
                z-index: 999999;
                font-family: "Avenir Next", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
                color: var(--cg-text);
                overflow: hidden;
                display: flex;
                flex-direction: column;
            }
            #courseGrabberUI * {
                box-sizing: border-box;
            }
            .cg-header {
                padding: 15px 16px;
                background: #081e32;
                border-bottom: 1px solid var(--cg-border);
                cursor: move;
                display: flex;
                justify-content: space-between;
                align-items: center;
                user-select: none;
            }
            .cg-title {
                font-size: 16px;
                font-weight: 700;
                letter-spacing: 0.04em;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .cg-controls {
                display: flex;
                gap: 6px;
            }
            .cg-close,
            .cg-minimize {
                background: #173750;
                border: 1px solid #31536c;
                color: var(--cg-text);
                width: 30px;
                height: 30px;
                border-radius: 8px;
                cursor: pointer;
                font-size: 17px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                transition: background-color 160ms ease, border-color 160ms ease, transform 160ms ease;
            }
            .cg-close:hover {
                background: #5a2632;
                border-color: var(--cg-danger);
                transform: rotate(90deg);
            }
            .cg-minimize:hover {
                background: #24506e;
                border-color: var(--cg-focus);
            }
            .cg-body {
                padding: 14px;
                overflow-y: auto;
                flex: 1;
                scrollbar-color: #496780 transparent;
            }
            .cg-section {
                background: var(--cg-surface-raised);
                border: 1px solid #244660;
                border-radius: 12px;
                padding: 13px;
                margin-bottom: 12px;
                box-shadow: 0 1px 0 rgba(255, 255, 255, 0.035) inset;
            }
            .cg-section:last-child {
                margin-bottom: 0;
            }
            .cg-section-title {
                color: var(--cg-text);
                font-size: 12px;
                font-weight: 700;
                letter-spacing: 0.07em;
                margin-bottom: 10px;
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .cg-input {
                width: 100%;
                padding: 10px 11px;
                border: 1px solid #365873;
                background: var(--cg-surface-quiet);
                border-radius: 8px;
                color: var(--cg-text);
                font-size: 13px;
                margin-bottom: 8px;
                transition: border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
            }
            .cg-input:hover {
                border-color: #58809d;
            }
            .cg-input:focus {
                outline: none;
                border-color: var(--cg-focus);
                background: #0d2940;
                box-shadow: 0 0 0 3px rgba(138, 217, 255, 0.16);
            }
            .cg-input::placeholder {
                color: #8398aa;
            }
            .cg-btn {
                min-height: 36px;
                padding: 9px 13px;
                border: 1px solid transparent;
                border-radius: 8px;
                cursor: pointer;
                font-size: 13px;
                font-weight: 700;
                letter-spacing: 0.01em;
                transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, transform 160ms ease, box-shadow 160ms ease;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                justify-content: center;
            }
            .cg-btn:hover:not(:disabled) {
                transform: translateY(-1px);
            }
            .cg-btn:disabled {
                cursor: not-allowed;
                opacity: 0.48;
            }
            .cg-btn-primary {
                background: var(--cg-success);
                border-color: #68e4ba;
                color: #06261f;
                box-shadow: 0 7px 18px rgba(66, 214, 164, 0.16);
            }
            .cg-btn-primary:hover:not(:disabled) {
                background: #66e1b7;
                box-shadow: 0 9px 20px rgba(66, 214, 164, 0.25);
            }
            .cg-btn-danger {
                background: #9e3d49;
                border-color: #d55a63;
                color: #fff7f5;
            }
            .cg-btn-danger:hover:not(:disabled) {
                background: var(--cg-danger);
            }
            .cg-btn-secondary {
                background: #173a55;
                border-color: #315873;
                color: #dfeaf0;
            }
            .cg-btn-secondary:hover:not(:disabled) {
                background: #24516f;
                border-color: #56809d;
            }
            .cg-btn-small {
                min-height: 32px;
                padding: 6px 10px;
                font-size: 12px;
            }
            .cg-btn-group {
                display: flex;
                gap: 8px;
                margin-top: 10px;
            }
            .cg-course-list {
                max-height: 220px;
                overflow-y: auto;
                margin-top: 10px;
                scrollbar-color: #496780 transparent;
            }
            .cg-course-item {
                background: #0d2941;
                border: 1px solid #284c68;
                padding: 11px;
                border-radius: 9px;
                margin-bottom: 8px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                transition: background-color 160ms ease, border-color 160ms ease;
            }
            .cg-course-item:last-child {
                margin-bottom: 0;
            }
            .cg-course-item:hover {
                background: #11334f;
                border-color: #4e7795;
            }
            .cg-course-info {
                flex: 1;
                min-width: 0;
                font-size: 13px;
            }
            .cg-course-code {
                color: var(--cg-text);
                font-weight: 700;
                margin-bottom: 5px;
                overflow-wrap: anywhere;
            }
            .cg-course-meta {
                color: var(--cg-muted);
                font-size: 11px;
            }
            .cg-status {
                padding: 10px 11px;
                background: #0c2b40;
                border: 1px solid #28536a;
                border-radius: 8px;
                font-size: 13px;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .cg-status-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: var(--cg-success);
                box-shadow: 0 0 0 4px rgba(66, 214, 164, 0.13);
                animation: cg-pulse 2s infinite;
            }
            @keyframes cg-pulse {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.5; }
            }
            .cg-log-area {
                background: #061827;
                border: 1px solid #203f57;
                border-radius: 8px;
                padding: 11px;
                max-height: 168px;
                overflow-y: auto;
                color: #d5e1e8;
                font-size: 11px;
                font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
                line-height: 1.65;
                scrollbar-color: #496780 transparent;
            }
            .cg-log-item {
                margin-bottom: 4px;
            }
            .cg-log-success { color: var(--cg-success); }
            .cg-log-error { color: #ff8c91; }
            .cg-log-warning { color: var(--cg-warning); }
            .cg-log-info { color: #86d5ff; }
            .cg-badge {
                display: inline-block;
                padding: 3px 7px;
                background: #1d4059;
                border: 1px solid #3b647e;
                border-radius: 999px;
                color: #d7e6ee;
                font-size: 11px;
                margin-left: 6px;
            }
            .cg-badge-success {
                background: rgba(66, 214, 164, 0.16);
                border-color: rgba(66, 214, 164, 0.45);
                color: #9bf0cf;
            }
            .cg-badge-running {
                background: rgba(66, 214, 164, 0.16);
                border: 1px solid rgba(66, 214, 164, 0.45);
                border-radius: 999px;
                color: #9bf0cf;
                padding: 3px 8px;
            }
            .cg-minimized {
                height: auto !important;
                width: 112px !important;
            }
            .cg-minimized .cg-body,
            .cg-minimized .cg-title {
                display: none !important;
            }
            .cg-filter-input {
                font-size: 12px;
                margin-bottom: 4px;
            }
            .cg-help-text {
                color: var(--cg-muted);
                font-size: 11px;
                line-height: 1.5;
                margin-top: 4px;
            }
            .cg-timer-display {
                background: #3d2e16;
                border: 1px solid #9e7132;
                color: #ffe0a4;
                padding: 14px;
                border-radius: 8px;
                text-align: center;
                font-size: 24px;
                font-weight: 700;
                letter-spacing: 0.08em;
                margin-top: 10px;
                font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
            }
            .cg-timer-active {
                background: #4a3516;
                animation: cg-timer-pulse 2s infinite;
            }
            @keyframes cg-timer-pulse {
                0%, 100% { box-shadow: 0 0 0 0 rgba(243, 182, 77, 0.14); }
                50% { box-shadow: 0 0 0 8px rgba(243, 182, 77, 0); }
            }
            .cg-time-input-group {
                display: flex;
                gap: 8px;
                align-items: center;
            }
            .cg-time-input-group input {
                flex: 1;
            }
            .cg-course-filters {
                background: #0a2135;
                border-left: 2px solid #3f6e8d;
                padding: 8px;
                border-radius: 0 6px 6px 0;
                margin-top: 7px;
                font-size: 11px;
            }
            .cg-course-filter-item {
                color: #c3d1da;
                margin-bottom: 4px;
                display: flex;
                align-items: center;
                gap: 4px;
                overflow-wrap: anywhere;
            }
            .cg-course-filter-item:last-child {
                margin-bottom: 0;
            }
            .cg-filter-label {
                color: #93acc0;
                min-width: 40px;
            }
            .cg-course-actions {
                display: flex;
                gap: 4px;
                flex-direction: column;
            }
            #courseGrabberUI button:focus-visible,
            #courseGrabberUI input:focus-visible {
                outline: 2px solid var(--cg-focus);
                outline-offset: 2px;
            }
            @media (max-width: 520px) {
                #courseGrabberUI {
                    top: 12px;
                    right: 12px;
                    width: calc(100vw - 24px);
                    max-height: calc(100vh - 24px);
                    border-radius: 14px;
                }
                .cg-header {
                    padding: 12px;
                }
                .cg-body {
                    padding: 10px;
                }
                .cg-section {
                    padding: 11px;
                    margin-bottom: 10px;
                }
                .cg-course-item {
                    align-items: flex-start;
                }
                .cg-course-actions {
                    flex-direction: row;
                }
            }
            @media (prefers-reduced-motion: reduce) {
                #courseGrabberUI *,
                #courseGrabberUI *::before,
                #courseGrabberUI *::after {
                    animation-duration: 0.01ms !important;
                    animation-iteration-count: 1 !important;
                    scroll-behavior: auto !important;
                    transition-duration: 0.01ms !important;
                }
            }
        `;
    document.head.appendChild(style);

    // 创建UI容器
    const ui = document.createElement("div");
    ui.id = "courseGrabberUI";
    ui.innerHTML = `
            <div class="cg-header">
                <div class="cg-title">
                    <span>🎓</span>
                    <span>自动抢课</span>
                </div>
                <div class="cg-controls">
                    <button class="cg-minimize" id="cg-minimize-btn" title="最小化">−</button>
                    <button class="cg-close" id="cg-close-btn" title="关闭">×</button>
                </div>
            </div>
            <div class="cg-body">
                <!-- 状态显示 -->
                <div class="cg-section">
                    <div class="cg-section-title">📊 运行状态</div>
                    <div id="cg-status-display">
                        <div class="cg-status">
                            <span>状态:</span>
                            <span id="cg-status-text">未运行</span>
                        </div>
                    </div>
                </div>

                <!-- 课程管理 -->
                <div class="cg-section">
                    <div class="cg-section-title">📚 添加目标课程</div>
                    <input type="text" class="cg-input" id="cg-course-code" placeholder="课程号或课程名称 (例: 23286514 或 机器学习)">
                    <input type="number" class="cg-input" id="cg-course-priority" placeholder="优先级 (数字越小优先级越高)" value="1" min="1">
                    
                    <div class="cg-section-title" style="font-size: 13px; margin-top: 12px; margin-bottom: 8px;"> 目标课程的过滤器 (可选)</div>
                    <input type="text" class="cg-input cg-filter-input" id="cg-time-filter" placeholder="时间过滤 (例: 星期一,第1-2节)">
                    <div class="cg-help-text">多个关键词用逗号分隔，满足任意一个即可</div>
                    <input type="text" class="cg-input cg-filter-input" id="cg-teacher-filter" placeholder="教师过滤 (例: 张三,讲师)">
                    <div class="cg-help-text">支持教师姓名或职称，满足任意一个即可</div>

                    <div class="cg-section-title" style="font-size: 13px; margin-top: 12px; margin-bottom: 8px;"> 替换课程 (可选)</div>
                    <input type="text" class="cg-input cg-filter-input" id="cg-replace-code" placeholder="要替换的课程号 (例: 23306047)">
                    <div class="cg-help-text">选中新课程前，先退选此课程（用于换课）</div>
                    
                    <button class="cg-btn cg-btn-secondary cg-btn-small" id="cg-add-course" style="width: 100%; margin-top: 12px;">➕ 添加课程</button>
                </div>

                <!-- 目标课程列表 -->
                <div class="cg-section">
                    <div class="cg-section-title">📋 目标课程列表</div>
                    <div class="cg-course-list" id="cg-course-list"></div>
                </div>

                <!-- 定时开抢 -->
                <div class="cg-section">
                    <div class="cg-section-title">⏰ 定时开抢</div>
                    <div class="cg-time-input-group">
                        <input type="datetime-local" class="cg-input" id="cg-schedule-time" placeholder="选择开抢时间">
                        <button class="cg-btn cg-btn-secondary cg-btn-small" id="cg-schedule-btn">确定</button>
                    </div>
                    <div class="cg-help-text">设置自动开抢时间，到时自动开始抢课</div>
                    <div id="cg-timer-display" style="display: none;"></div>
                </div>

                <!-- 控制按钮 -->
                <div class="cg-section">
                    <div class="cg-btn-group">
                        <button class="cg-btn cg-btn-primary" id="cg-start-btn" style="flex: 1;">🚀 开始抢课</button>
                        <button class="cg-btn cg-btn-danger" id="cg-stop-btn" style="flex: 1;" disabled>⏹️ 停止</button>
                    </div>
                    <div class="cg-btn-group">
                        <button class="cg-btn cg-btn-secondary cg-btn-small" id="cg-status-btn" style="flex: 1;">📊 查看状态</button>
                        <button class="cg-btn cg-btn-secondary cg-btn-small" id="cg-debug-btn" style="flex: 1;">🔍 调试</button>
                    </div>
                </div>

                <!-- 日志显示 -->
                <div class="cg-section">
                    <div class="cg-section-title">📝 运行日志</div>
                    <div class="cg-log-area" id="cg-log-area"></div>
                </div>
            </div>
        `;

    document.body.appendChild(ui);
    if (!document.getElementById("cg-tm-reopen")) {
      const opener = document.createElement("button");
      opener.id = "cg-tm-reopen";
      opener.type = "button";
      opener.textContent = "选课助手";
      opener.title = "重新打开上海大学选课助手";
      opener.style.cssText = "position:fixed;right:20px;bottom:24px;z-index:999999;" +
        "background:#173a55;color:#fff;border:1px solid #8ad9ff;border-radius:20px;" +
        "padding:9px 15px;cursor:pointer;font:14px Microsoft YaHei,sans-serif;display:none";
      opener.onclick = () => {
        const current = document.getElementById("courseGrabberUI");
        if (current) current.style.display = "flex";
        opener.style.display = "none";
      };
      document.body.appendChild(opener);
    }

    // 添加拖拽功能
    makeDraggable(ui);

    // 绑定事件
    bindUIEvents();

    // 新增只读精准匹配检查入口，无需先开启抢课。
    const debugButton=document.getElementById("cg-debug-btn");
    if(debugButton && !document.getElementById("cg-precise-inspect-btn")) {
      const btn=document.createElement("button");
      btn.id="cg-precise-inspect-btn";
      btn.className="cg-btn cg-btn-secondary cg-btn-small";
      btn.textContent="展开目标并逐班检查";
      btn.style.cssText="width:100%;margin-top:8px";
      btn.onclick=()=>{
        for (const c of TARGET_COURSES) expandCourseByCode(typeof c==="string"?c:c.code);
        setTimeout(()=>window.grab.preview(),650);
      };
      debugButton.parentElement?.insertAdjacentElement("afterend",btn);
    }
    // 初始化课程列表
    updateCourseList();

    // 闭包日志已在 log() 中直接显示到 UI；提供复制诊断日志按钮。
    const logArea=document.getElementById("cg-log-area");
    if (logArea && !document.getElementById("cg-copy-log")) {
      const btn=document.createElement("button");
      btn.id="cg-copy-log"; btn.type="button"; btn.textContent="复制诊断日志";
      btn.style.cssText="margin-top:8px;padding:7px;color:white;background:#173a55;border:1px solid #315873;border-radius:6px;cursor:pointer";
      btn.onclick=()=>{
        const content=diagnosisLog.join("\n") || "当前页面暂无日志";
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(content).then(()=>{
            addUILog("success","诊断日志已复制");
          }).catch(()=>window.prompt("请手动复制日志",content));
        } else window.prompt("请手动复制日志",content);
      };
      logArea.insertAdjacentElement("afterend",btn);
    }

    console.log(
      "%c✨ UI界面已加载！可拖动面板到任意位置",
      "color: #43e97b; font-weight: bold; font-size: 14px;",
    );
  }

  // 使UI可拖拽
  function makeDraggable(element) {
    const header = element.querySelector(".cg-header");
    let pos1 = 0,
      pos2 = 0,
      pos3 = 0,
      pos4 = 0;

    header.onmousedown = dragMouseDown;

    function dragMouseDown(e) {
      e.preventDefault();
      pos3 = e.clientX;
      pos4 = e.clientY;
      document.onmouseup = closeDragElement;
      document.onmousemove = elementDrag;
    }

    function elementDrag(e) {
      e.preventDefault();
      pos1 = pos3 - e.clientX;
      pos2 = pos4 - e.clientY;
      pos3 = e.clientX;
      pos4 = e.clientY;
      element.style.top = element.offsetTop - pos2 + "px";
      element.style.left = element.offsetLeft - pos1 + "px";
      element.style.right = "auto";
    }

    function closeDragElement() {
      document.onmouseup = null;
      document.onmousemove = null;
    }
  }

  // 绑定UI事件
  function bindUIEvents() {
    // 关闭按钮
    document.getElementById("cg-close-btn").onclick = () => {
      document.getElementById("courseGrabberUI").style.display = "none";
      const opener = document.getElementById("cg-tm-reopen");
      if (opener) opener.style.display = "block";
    };

    // 最小化按钮
    document.getElementById("cg-minimize-btn").onclick = () => {
      const ui = document.getElementById("courseGrabberUI");
      ui.classList.toggle("cg-minimized");
      const btn = document.getElementById("cg-minimize-btn");
      btn.textContent = ui.classList.contains("cg-minimized") ? "□" : "−";
    };

    // 添加课程
    document.getElementById("cg-add-course").onclick = () => {
      const code = document.getElementById("cg-course-code").value.trim();
      const priority =
        parseInt(document.getElementById("cg-course-priority").value) || 1;

      if (!code) {
        alert("请输入课程号！");
        return;
      }

      // 检查是否已存在
      if (safeSome(TARGET_COURSES, (c) => c.code === code)) {
        alert("该课程已存在！");
        return;
      }

      // 获取替换课程和过滤器（使用querySelector作为备用方案）
      const replaceCodeEl = document.getElementById("cg-replace-code");
      const timeFilterEl = document.getElementById("cg-time-filter");
      const teacherFilterEl = document.getElementById("cg-teacher-filter");

      const replaceCode = (replaceCodeEl ? replaceCodeEl.value : "").trim();
      if (replaceCode) {
        alert("本版不支持自动退选保底课，请清空「替换课程」栏。");
        return;
      }
      const timeFilterInput = (timeFilterEl ? timeFilterEl.value : "").trim();
      const teacherFilterInput = (
        teacherFilterEl ? teacherFilterEl.value : ""
      ).trim();

      // 构造最终要推入的课程对象，避免作用域或外部修改影响
      const finalCourse = { code: code, priority: priority };
      if (replaceCode) finalCourse.replaceCode = replaceCode;

      // 使用安全的解析函数处理过滤器输入（避免被篡改的 Array.prototype.filter）
      const finalTimeFilter = safeParseFilterInput(timeFilterInput);
      if (finalTimeFilter.length > 0) {
        finalCourse.timeFilter = finalTimeFilter;
      }

      const finalTeacherFilter = safeParseFilterInput(teacherFilterInput);
      if (finalTeacherFilter.length > 0) {
        finalCourse.teacherFilter = finalTeacherFilter;
      }

      // 直接推入 finalCourse（是新对象）
      TARGET_COURSES.push(finalCourse);

      // 清空所有输入
      document.getElementById("cg-course-code").value = "";
      document.getElementById("cg-course-priority").value = "1";
      document.getElementById("cg-replace-code").value = "";
      document.getElementById("cg-time-filter").value = "";
      document.getElementById("cg-teacher-filter").value = "";

      updateCourseList();

      let logMsg = `已添加课程: ${code} (优先级: ${priority})`;
      if (finalCourse.replaceCode)
        logMsg += ` [替换: ${finalCourse.replaceCode}]`;
      if (finalCourse.timeFilter && finalCourse.timeFilter.length > 0) {
        logMsg += ` [时间过滤: ${finalCourse.timeFilter.join(", ")}]`;
      }
      if (finalCourse.teacherFilter && finalCourse.teacherFilter.length > 0) {
        logMsg += ` [教师过滤: ${finalCourse.teacherFilter.join(", ")}]`;
      }
      addUILog("success", logMsg);
    };

    // 开始抢课
    document.getElementById("cg-start-btn").onclick = () => {
      if (TARGET_COURSES.length === 0) {
        alert("请先添加至少一门课程！");
        return;
      }

      window.grab.start();
      document.getElementById("cg-start-btn").disabled = sessionExpired || isRunning;
      document.getElementById("cg-stop-btn").disabled = !isRunning;
      updateStatusDisplay();
    };

    // 停止抢课
    document.getElementById("cg-stop-btn").onclick = () => {
      window.grab.stop();
      document.getElementById("cg-start-btn").disabled = sessionExpired;
      document.getElementById("cg-stop-btn").disabled = true;
      updateStatusDisplay();
    };

    // 查看状态
    document.getElementById("cg-status-btn").onclick = () => {
      window.grab.status();
    };

    // 调试
    document.getElementById("cg-debug-btn").onclick = () => {
      window.grab.debug();
    };

    // 定时开抢
    document.getElementById("cg-schedule-btn").onclick = () => {
      const timeInput = document.getElementById("cg-schedule-time");
      const timeValue = timeInput.value;

      if (!timeValue) {
        alert("请先选择开抢时间！");
        return;
      }

      const scheduleTime = new Date(timeValue);
      const now = new Date();

      if (scheduleTime <= now) {
        alert("开抢时间必须大于当前时间！");
        return;
      }

      if (TARGET_COURSES.length === 0) {
        alert("请先添加至少一门课程！");
        return;
      }

      setScheduledStart(scheduleTime);
    };

    // 定期更新状态
    if (!sessionExpired) statusIntervalId = setInterval(updateStatusDisplay, 1000);
    updateStatusDisplay();
  }

  // 更新课程列表显示
  function updateCourseList() {
    cgSaveLocalCourses();
    const list = document.getElementById("cg-course-list");
    if (TARGET_COURSES.length === 0) {
      list.innerHTML =
        '<div style="text-align: center; opacity: 0.6; padding: 20px;">暂无课程，请先添加课程</div>';
      return;
    }

    list.innerHTML = TARGET_COURSES.map((course, index) => {
      const hasConfig =
        course.replaceCode || course.timeFilter || course.teacherFilter;

      let filterHTML = "";
      if (hasConfig) {
        filterHTML = '<div class="cg-course-filters">';
        if (course.replaceCode) {
          filterHTML += `<div class="cg-course-filter-item"><span class="cg-filter-label">🔄 替换:</span><span>${course.replaceCode}</span></div>`;
        }
        if (course.timeFilter) {
          filterHTML += `<div class="cg-course-filter-item"><span class="cg-filter-label">⏰ 时间:</span><span>${course.timeFilter.join(", ")}</span></div>`;
        }
        if (course.teacherFilter) {
          filterHTML += `<div class="cg-course-filter-item"><span class="cg-filter-label">👨‍🏫 教师:</span><span>${course.teacherFilter.join(", ")}</span></div>`;
        }
        filterHTML += "</div>";
      } else {
        filterHTML =
          '<div class="cg-course-meta" style="opacity: 0.6;">🔓 无配置</div>';
      }

      return `
                <div class="cg-course-item">
                    <div class="cg-course-info">
                        <div class="cg-course-code">${course.code} <span class="cg-badge">优先级: ${course.priority}</span></div>
                        ${filterHTML}
                    </div>
                    <div class="cg-course-actions">
                        <button class="cg-btn cg-btn-secondary cg-btn-small" onclick="window.editCourseUI(${index})" title="编辑过滤器">✏️</button>
                        <button class="cg-btn cg-btn-danger cg-btn-small" onclick="window.removeCourseUI(${index})" title="删除课程">🗑️</button>
                    </div>
                </div>
            `;
    }).join("");
  }

  // 删除课程（UI调用）
  window.removeCourseUI = (index) => {
    const course = TARGET_COURSES[index];
    if (confirm(`确定要删除课程 ${course.code} 吗？`)) {
      TARGET_COURSES.splice(index, 1);
      updateCourseList();
      addUILog("warning", `已删除课程: ${course.code}`);
    }
  };

  // 编辑课程过滤器（UI调用）
  window.editCourseUI = (index) => {
    const course = TARGET_COURSES[index];

    const replaceCode = prompt(
      `编辑课程 ${course.code} 的替换课程\n\n输入要替换的课程号，留空表示不替换\n例如: 23306047`,
      course.replaceCode || "",
    );

    if (replaceCode === null) return; // 用户取消
    if (replaceCode.trim()) {
      alert("本版不支持自动退选保底课，请清空替换课程。");
      return;
    }

    const timeFilter = prompt(
      `编辑课程 ${course.code} 的时间过滤器\n\n多个关键词用逗号分隔，留空表示不过滤\n例如: 星期一,第1-2节`,
      course.timeFilter ? course.timeFilter.join(",") : "",
    );

    if (timeFilter === null) return; // 用户取消

    const teacherFilter = prompt(
      `编辑课程 ${course.code} 的教师过滤器\n\n多个关键词用逗号分隔，留空表示不过滤\n例如: 张三,讲师`,
      course.teacherFilter ? course.teacherFilter.join(",") : "",
    );

    if (teacherFilter === null) return; // 用户取消

    // 更新课程配置
    if (replaceCode.trim()) {
      course.replaceCode = replaceCode.trim();
    } else {
      delete course.replaceCode;
    }

    // 使用安全的解析函数处理过滤器输入（避免被篡改的 Array.prototype.filter）
    const parsedTimeFilter = safeParseFilterInput(timeFilter);
    if (parsedTimeFilter.length > 0) {
      course.timeFilter = parsedTimeFilter;
    } else {
      delete course.timeFilter;
    }

    const parsedTeacherFilter = safeParseFilterInput(teacherFilter);
    if (parsedTeacherFilter.length > 0) {
      course.teacherFilter = parsedTeacherFilter;
    } else {
      delete course.teacherFilter;
    }

    updateCourseList();
    addUILog("info", `已更新课程 ${course.code} 的过滤器`);
  };

  // 更新状态显示
  function updateStatusDisplay() {
    if (sessionExpired) { enforceSessionUI(); return; }
    const statusText = document.getElementById("cg-status-text");

    if (statusText) {
      if (isRunning) {
        statusText.innerHTML = '<span class="cg-status-dot"></span>运行中';
        statusText.className = "cg-badge-running";
      } else {
        statusText.textContent = "未运行";
        statusText.className = "";
      }
    }
  }

  // 添加UI日志
  function addUILog(type, message) {
    const logArea = document.getElementById("cg-log-area");
    if (!logArea) return;

    const time = new Date().toLocaleTimeString();
    const logItem = document.createElement("div");
    logItem.className = `cg-log-item cg-log-${type}`;
    logItem.textContent = `[${time}] ${message}`;

    logArea.appendChild(logItem);
    logArea.scrollTop = logArea.scrollHeight;

    // 限制日志数量
    while (logArea.children.length > 100) {
      logArea.removeChild(logArea.firstChild);
    }
  }

  // 劫持日志函数
  function interceptLogs() {
    const originalLog = log;
    window.log = function (message, type = "info", courseCode = null) {
      originalLog(message, type, courseCode);
      const prefix = courseCode ? `[${courseCode}] ` : "";
      addUILog(type, prefix + message);
    };
  }

  // 设置定时开抢
  function setScheduledStart(targetTime) {
    if (!checkSession()) { enforceSessionUI(); return; }
    // 取消之前的定时器
    if (schedulerIntervalId) {
      clearInterval(schedulerIntervalId);
    }

    scheduledTime = targetTime;
    isScheduled = true;

    // 显示倒计时
    const timerDisplay = document.getElementById("cg-timer-display");
    timerDisplay.style.display = "block";
    timerDisplay.className = "cg-timer-display cg-timer-active";

    // 禁用立即开始按钮
    document.getElementById("cg-start-btn").disabled = true;
    document.getElementById("cg-schedule-btn").textContent = "❌ 取消";
    document.getElementById("cg-schedule-btn").onclick = cancelScheduledStart;

    addUILog("info", `已设置定时开抢: ${targetTime.toLocaleString()}`);
    log(
      `⏰ 定时开抢已设置，将在 ${targetTime.toLocaleString()} 自动开始`,
      "success",
    );

    // 启动倒计时
    schedulerIntervalId = setInterval(() => {
      if (!checkSession() || !isScheduled) return;
      const now = new Date();
      const diff = scheduledTime - now;

      if (diff <= 0) {
        // 时间到，开始抢课
        clearInterval(schedulerIntervalId);
        isScheduled = false;
        timerDisplay.style.display = "none";

        addUILog("success", "⏰ 定时时间已到，开始抢课！");
        log("⏰ 定时时间已到，自动开始抢课！", "success");

        // 重置按钮
        document.getElementById("cg-schedule-btn").textContent = "⏰ 设置";
        document.getElementById("cg-schedule-btn").onclick =
          document.getElementById("cg-schedule-btn").onclick;

        // 开始抢课
        window.grab.start();
        if (!isRunning || sessionExpired) { enforceSessionUI(); return; }
        document.getElementById("cg-start-btn").disabled = true;
        document.getElementById("cg-stop-btn").disabled = false;
      } else {
        // 更新倒计时显示
        updateCountdown(diff);
      }
    }, 100);
  }

  // 取消定时开抢
  function cancelScheduledStart() {
    if (schedulerIntervalId) {
      clearInterval(schedulerIntervalId);
    }

    scheduledTime = null;
    isScheduled = false;

    const timerDisplay = document.getElementById("cg-timer-display");
    timerDisplay.style.display = "none";

    document.getElementById("cg-start-btn").disabled = sessionExpired;
    document.getElementById("cg-schedule-btn").textContent = "⏰ 设置";

    // 重新绑定设置事件
    const scheduleBtn = document.getElementById("cg-schedule-btn");
    scheduleBtn.onclick = () => {
      const timeInput = document.getElementById("cg-schedule-time");
      const timeValue = timeInput.value;

      if (!timeValue) {
        alert("请先选择开抢时间！");
        return;
      }

      const scheduleTime = new Date(timeValue);
      const now = new Date();

      if (scheduleTime <= now) {
        alert("开抢时间必须大于当前时间！");
        return;
      }

      if (TARGET_COURSES.length === 0) {
        alert("请先添加至少一门课程！");
        return;
      }

      setScheduledStart(scheduleTime);
    };

    addUILog("warning", "已取消定时开抢");
    log("⏰ 定时开抢已取消", "warning");
  }

  // 更新倒计时显示
  function updateCountdown(milliseconds) {
    const timerDisplay = document.getElementById("cg-timer-display");
    if (!timerDisplay) return;

    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const ms = Math.floor((milliseconds % 1000) / 10);

    let timeString = "";
    if (hours > 0) {
      timeString = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    } else {
      timeString = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
    }

    timerDisplay.textContent = `⏰ ${timeString}`;

    // 最后10秒加速闪烁
    if (totalSeconds <= 10 && totalSeconds > 0) {
      timerDisplay.style.animation = "timerPulse 0.5s infinite";
    }
  }

  installSessionGuard();

  // 自动创建UI
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createUI);
  } else {
    createUI();
  }

  // 提供手动显示UI的方法
  window.showGrabberUI = () => {
    const ui = document.getElementById("courseGrabberUI");
    if (ui) {
      ui.style.display = "flex";
      const opener = document.getElementById("cg-tm-reopen");
      if (opener) opener.style.display = "none";
    } else {
      createUI();
    }
  };
})();

    } catch (e) {
      window.__ROLAND_CG_TAMPER_LOADED__ = false;
      console.error("[上海大学选课助手] 油猴版初始化失败", e);
      throw e;
    }
    return true;
  }
  if (!initializeWhenReady()) {
    watcher = window.setInterval(() => {
      startupAttempts++;
      if (initializeWhenReady() || startupAttempts >= 75) {
        window.clearInterval(watcher);
        watcher = null;
      }
    }, 800);
  }
})();
