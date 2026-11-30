/**
 * 一张图服务地址统一入口（底图瓦片 + 业务动态图层共用）。
 *
 * 背景：部分客户浏览器/网络会拦截 https://service-api.onemap.sh.cegn.cn，
 * 导致“一张图”整块出不来。这里在启动时探测主地址是否可用：
 *  - 可用：继续用主地址（不拦截的浏览器行为不变）；
 *  - 不可用：整站切到备用地址 http://10.89.11.44:8093/ditu + 原路径。
 *
 * 探测方式用 <img> 加载一张上海范围内确定存在的瓦片：
 * 瓦片本身就是 <img> 请求，不受 CORS 限制，能真实反映“地图图像能不能出来”。
 *
 * 现场手动强制切换（排查问题用）：
 *  - 地址栏加参数：?oneMap=local（强制备用） / ?oneMap=cloud（强制主地址）
 *  - 或 localStorage.setItem("oneMapBase", "local"/"cloud"/完整地址)
 *  - 或控制台查看 window.__ONE_MAP_BASE__ 确认当前实际使用的地址
 */
define([], function () {
    // 主地址（上海市一张图服务）
    var PRIMARY = "https://service-api.onemap.sh.cegn.cn";
    // 备用地址（内网服务，路径结构与主地址一致，仅在前面多了 /ditu 前缀）
    var FALLBACK = "http://10.89.11.44:8093/ditu";

    // 探测用瓦片：上海范围，level 10 下算得 row=418、col=857，正常必然存在
    var PROBE_PATH = "/OneMapServer/rest/services/j02_basemap_dark/MapServer/tile/10/418/857";
    var PROBE_TOKEN = "d01b7f932ff44c04bd0b026e9daaae97";
    // 主地址探测超时（毫秒）：被防火墙静默拦截时不会报错，只会一直挂着，必须靠超时兜底
    var PROBE_TIMEOUT = 3000;

    var current = null;      // 当前实际使用的地址
    var resolved = false;    // 是否已完成选择
    var waiters = [];        // 等待结果的回调
    var promise = null;      // 探测 Promise

    function normalize(base) {
        return String(base || "").replace(/\/+$/, "");
    }

    // 读取手动指定（URL 参数优先，其次 localStorage），没有则返回 null
    function readOverride() {
        var value = null;
        try {
            var match = /[?&]oneMap=([^&]+)/.exec(window.location.search || "");
            if (match) {
                value = decodeURIComponent(match[1]);
            }
            if (!value && window.localStorage) {
                value = window.localStorage.getItem("oneMapBase");
            }
        } catch (e) {
            value = null;
        }
        if (!value) return null;
        if (value === "local" || value === "fallback") return FALLBACK;
        if (value === "cloud" || value === "primary") return PRIMARY;
        if (/^https?:\/\//i.test(value)) return normalize(value);
        return null;
    }

    function setBase(base, reason) {
        current = normalize(base);
        resolved = true;
        window.__ONE_MAP_BASE__ = current;
        try {
            console.log("[OneMap] 地图服务地址：" + current + "（" + reason + "）");
            // 备用地址是 http，页面若是 https 会被浏览器按混合内容拦截，这里先提示，便于现场排查
            if (current === FALLBACK && window.location.protocol === "https:") {
                console.warn("[OneMap] 当前页面为 https，http 备用地址可能被浏览器以混合内容拦截；" +
                    "需要服务器把 /ditu 反向代理到 10.89.11.44:8093，或改用 http 访问大屏页面。");
            }
        } catch (e) { /* ignore */ }

        var list = waiters;
        waiters = [];
        for (var i = 0; i < list.length; i++) {
            try {
                list[i](current);
            } catch (e) { /* ignore */ }
        }
    }

    // 用图片探测某个地址上的一张瓦片能不能加载出来
    function probe(base) {
        return new Promise(function (resolve) {
            var img = new Image();
            var finished = false;

            function finish(ok) {
                if (finished) return;
                finished = true;
                clearTimeout(timer);
                img.onload = null;
                img.onerror = null;
                resolve(ok);
            }

            var timer = setTimeout(function () {
                finish(false);
            }, PROBE_TIMEOUT);

            img.onload = function () {
                finish(true);
            };
            img.onerror = function () {
                finish(false);
            };
            // _probe 防止命中浏览器缓存的旧结果
            img.src = base + PROBE_PATH + "?jcmp-token=" + PROBE_TOKEN + "&_probe=" + (new Date().getTime());
        });
    }

    // 开始探测（只探测一次，重复调用返回同一个 Promise）
    function detect() {
        if (promise) return promise;

        if (typeof Promise === "undefined") {
            setBase(PRIMARY, "浏览器不支持 Promise，使用主地址");
            promise = { then: function (cb) { cb(current); return this; } };
            return promise;
        }

        var forced = readOverride();
        if (forced) {
            setBase(forced, "手动指定");
            promise = Promise.resolve(current);
            return promise;
        }

        promise = probe(PRIMARY).then(function (primaryOk) {
            if (primaryOk) {
                setBase(PRIMARY, "主地址可用");
                return current;
            }
            // 主地址被拦截/超时，再确认备用地址是否可达
            return probe(FALLBACK).then(function (fallbackOk) {
                if (fallbackOk) {
                    setBase(FALLBACK, "主地址不可用，已切换备用地址");
                } else {
                    // 两个都探测失败时保持原行为（主地址），避免因一次偶发失败把本来正常的现场切到内网地址
                    setBase(PRIMARY, "主地址与备用地址均探测失败，暂用主地址");
                }
                return current;
            });
        });
        return promise;
    }

    // 探测完成后回调（已完成则立即回调）
    function ensure(callback) {
        detect();
        if (resolved) {
            if (typeof callback === "function") callback(current);
            return promise;
        }
        if (typeof callback === "function") {
            waiters.push(callback);
        }
        return promise;
    }

    // 当前地址；探测未完成前默认返回主地址
    function get() {
        return current || PRIMARY;
    }

    // 拼接路径：OneMapBase.url("/geoscene/rest/...")
    function url(path) {
        if (!path) return get();
        return get() + (path.charAt(0) === "/" ? path : "/" + path);
    }

    function isFallback() {
        return get() === FALLBACK;
    }

    function isResolved() {
        return resolved;
    }

    // 模块一加载就开始探测，尽量不阻塞地图初始化
    detect();

    return {
        PRIMARY: PRIMARY,
        FALLBACK: FALLBACK,
        get: get,
        url: url,
        ensure: ensure,
        detect: detect,
        isFallback: isFallback,
        isResolved: isResolved
    };
});
