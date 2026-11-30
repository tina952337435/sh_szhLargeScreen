<template>
  <!-- 侧边栏 -->
  <aside class="aside">
    <tabToggleZT />
  </aside>

  <!-- 中上：实测时间 + 水利片/行政区切换 -->
  <div class="hnwk-center-top">
    <span class="tm-text">{{ curTm }}</span>
    <div class="areatype-switch">
      <span :class="['at-item', { active: areatype === '水利片区' }]" @click="switchAreatype('水利片区')">水利片</span>
      <span :class="['at-item', { active: areatype === '行政分区' }]" @click="switchAreatype('行政分区')">行政区</span>
    </div>
  </div>

  <!-- 左侧：大陆片汇总 -->
  <div class="hnwk-summary">
    <div class="summary-box">
      <div class="summary-title">
        大陆片
        <span class="summary-info">
          <svg viewBox="0 0 16 16" class="info-icon"><circle cx="8" cy="8" r="7" fill="none" stroke="#14a3a8" stroke-width="1.3"/><rect x="7.2" y="4" width="1.6" height="5" rx="0.8" fill="#14a3a8"/><rect x="7.2" y="10.6" width="1.6" height="1.6" rx="0.8" fill="#14a3a8"/></svg>
          <div class="info-tooltip">
            <div class="info-item"><b>可容纳库容：</b>保证/警戒水位库容 - 当前水位库容；</div>
            <div class="info-item"><b>纳雨量：</b>恶劣纳雨量～理想纳雨量</div>
            <div class="info-item"><b>理想纳雨量：</b>外排条件理想（降雨范围集中、无流域洪水、无潮位顶托）；</div>
            <div class="info-item"><b>恶劣纳雨量：</b>外排条件恶劣（全市大范围降雨、流域洪水叠加、潮位顶托）；</div>
            <div class="info-item"><b>预报雨量：</b>气象预报24/12小时雨量。</div>
          </div>
        </span>
      </div>
      <div class="summary-row">可容纳库容<span class="summary-val">{{ summary.knr }}<span class="summary-unit">百万m³</span></span></div>
      <div class="summary-row">当前水位<span class="summary-val">{{ summary.sw }}<span class="summary-unit">m</span></span></div>
      <div class="summary-row">预测最高水位<span class="summary-val">{{ summary.maxz }}<span class="summary-unit">m</span></span></div>
      <div class="summary-row">纳雨量<span class="summary-val">{{ summary.nyl }}<span class="summary-unit">mm</span></span></div>
    </div>
  </div>

  <!-- 右侧：可用库容计算（统一 m-box 外壳 + 通用 Table） -->
  <div class="g-rside" style="z-index: 300">
    <div style="width: 100%">
      <div class="m-box m-box-3" style="position: relative">
        <div class="title display_flex justify-content_flex-start align-items_center leftTop-radius layout_title px-2">
          <div class="d1"></div>
          <div class="d2"></div>
          <p class="base-p" id="title2">可用库容计算</p>
        </div>
        <div class="txt" style="display: flex; flex-direction: column;">
          <div class="hnwk-controls">
            <label class="ctrl-label">预报时段</label>
            <div class="ctrl-select" @click.stop="toggleDrop('time')">
              <span class="ctrl-value">{{ timeLabel }}</span>
              <i class="arrow">▾</i>
              <ul v-if="drop === 'time'" class="ctrl-drop">
                <li v-for="o in timeOptions" :key="o.value" :class="{ active: curType === o.value }" @click.stop="selectTime(o.value)">{{ o.label }}</li>
              </ul>
            </div>

            <label class="ctrl-label">对比类型</label>
            <div class="ctrl-select" @click.stop="toggleDrop('compare')">
              <span class="ctrl-value">{{ compareLabel }}</span>
              <i class="arrow">▾</i>
              <ul v-if="drop === 'compare'" class="ctrl-drop">
                <li v-for="o in compareOptions" :key="o.value" :class="{ active: curCompare === o.value }" @click.stop="selectCompare(o.value)">{{ o.label }}</li>
              </ul>
            </div>

            <button class="ctrl-btn" @click.stop="queryData">查询</button>
          </div>
          <div class="hnwk-tbl-wrap">
            <Table :headers="tableHeaders" :rows="tableRows" class="m-table wq-table" :border="0" :cellspacing="0" :cellpadding="0" />
          </div>
        </div>
        <div class="bot leftBottom-radius"></div>
      </div>
    </div>
  </div>

  <!-- 下拉遮罩 -->
  <div v-if="drop" class="drop-overlay" @click="drop = ''"></div>
</template>

<script setup>
import tabToggleZT from "@/components/tab/tabToggleZT.vue";
import * as PointMark from "@/utils/ArcGis/PointMark.js";
import Table from "@/components/Table/Table.vue";
import apimode from "@/api/mode/index.js";
import { normalizeSlpName } from "@/api/ComUnit.js";
import $ from "jquery";
import dayjs from "dayjs";
import { ref, computed, onMounted, onUnmounted } from "vue";

// 九个水利片中心点（接口未返回 lgtd/lttd 时兜底定位）
const AREA_CENTER = {
  "嘉宝北片": { lgtd: 121.364981, lttd: 31.431483 },
  "蕰南片": { lgtd: 121.418075, lttd: 31.267987 },
  "青松片": { lgtd: 121.237925, lttd: 31.161214 },
  "淀北片": { lgtd: 121.312259, lttd: 31.185824 },
  "淀南片": { lgtd: 121.359626, lttd: 31.069069 },
  "太北片": { lgtd: 120.939959, lttd: 31.044981 },
  "太南片": { lgtd: 121.023917, lttd: 30.989574 },
  "浦南东片": { lgtd: 121.361736, lttd: 30.830991 },
  "浦东片": { lgtd: 121.661734, lttd: 31.200663 },
};

// ===== 状态 =====
const curType = ref("24h");       // 预报时段：'24h' / '12h'
const curCompare = ref("bz");     // 对比类型：'bz' 保证 / 'jj' 警戒
const areatype = ref("水利片区"); // 分区类型：水利片区 / 行政分区
const curTm = ref("");            // 实测水位对应时间
const drop = ref("");             // 当前展开的下拉：'' / 'time' / 'compare'
const listData = ref([]);
const summaryData = ref(null);
const baseList = ref([]);   // 大陆片汇总固定用的“水利片区”数据，切行政区不跟随

const timeOptions = [
  { label: "未来24小时", value: "24h" },
  { label: "未来12小时", value: "12h" },
];
const compareOptions = [
  { label: "距保证水位", value: "bz" },
  { label: "距警戒水位", value: "jj" },
];

const timeLabel = computed(() => (timeOptions.find((o) => o.value === curType.value) || {}).label || "");
const compareLabel = computed(() => (compareOptions.find((o) => o.value === curCompare.value) || {}).label || "");
const compareColName = computed(() => (curCompare.value === "bz" ? "保证水位(m)" : "警戒水位(m)"));

// ===== 数值格式化 =====
function f2(v) { return v == null || v === "" ? "—" : Number(v).toFixed(2); }
function f1(v) { return v == null || v === "" ? "—" : Number(v).toFixed(1); }
function f0(v) { return v == null || v === "" ? "—" : Number(v).toFixed(0); }

// ===== 表格：水利片明细 =====
const tableRows = computed(() => {
  return (listData.value || []).map((e, i) => ({
    id: e.slpName,
    no: i + 1,
    name: e.slpName,
    maxz: f2(e.maxz),
    // 保证水位 grz / 警戒水位 wrz 随对比类型切换
    lvl: f2(curCompare.value === "bz" ? e.grz : e.wrz),
    // 最小可容纳库容：预测最高水位距保证/警戒库容（百万m³）
    cap: f2(curCompare.value === "bz" ? e.maxzbxsl : e.maxzjxsl),
  }));
});

// 通用 Table 表头（第 4 列随对比类型变化）
const tableHeaders = computed(() => [
  { name: "no", label: "序号", width: "14%" },
  { name: "name", label: "水利片", width: "24%" },
  { name: "maxz", label: "预测最高水位(m)" },
  { name: "lvl", label: compareColName.value },
  { name: "cap", label: "最小可容纳库容(百万m³)" },
]);

// ===== 左侧：大陆片汇总 =====
const summary = computed(() => {
  // 大陆片固定用“水利片区”数据（baseList），切到行政区时保持不变
  const list = (baseList.value && baseList.value.length) ? baseList.value : (listData.value || []);
  const s = summaryData.value || {};

  // 可容纳库容（百万m³）= 全市距保证水位剩余库容；summary 缺失时用各片求和兜底
  let knr = "—";
  if (s.bxsl != null) {
    knr = Number(s.bxsl).toFixed(2);
  } else {
    const sum = list.reduce((acc, e) => acc + (e.bxsl != null ? Number(e.bxsl) : 0), 0);
    if (list.length > 0) knr = sum.toFixed(2);
  }

  const range = (arr) => {
    const nums = arr.map(Number).filter((v) => !isNaN(v));
    if (nums.length === 0) return "—";
    return Math.min(...nums).toFixed(2) + " ~ " + Math.max(...nums).toFixed(2);
  };
  const swRange = range(list.map((e) => e.sw));
  const maxzRange = range(list.map((e) => e.maxz));

  // 纳雨量：警戒、保证 两口径区间
  let nylRange = "—";
  if (s.xjjNyl != null && s.nyl != null) {
    const a = Number(s.xjjNyl), b = Number(s.nyl);
    nylRange = Math.min(a, b).toFixed(1) + " ~ " + Math.max(a, b).toFixed(1);
  }

  // 预报降雨：当前接口未提供，如后续 summary 返回该字段则自动展示
  const rain = s.predRain != null ? Number(s.predRain).toFixed(1) : "—";

  return { knr, sw: swRange, maxz: maxzRange, nyl: nylRange, rain };
});

// ===== 数据加载 =====
function loadData() {
  if (window.loadingShow) window.loadingShow();
  apimode
    .findResultSwQuery({ swtype: "实测", type: curType.value, areatype: areatype.value })
    .then((res) => {
      const d = res.data || {};
      const payload = d.list || d.summary ? d : (d.data || {});
      listData.value = payload.list || [];
      // 大陆片汇总只在“水利片区”下更新；切行政区时保持上次水利片数据
      if (areatype.value === "水利片区") {
        baseList.value = payload.list || [];
        summaryData.value = payload.summary || null;
      }
      // 时间取各片实测水位时间的最新值
      const tms = listData.value.map((e) => e.tm).filter((t) => t);
      curTm.value = tms.length ? dayjs(tms.sort().pop()).format("YYYY-MM-DD HH:mm:ss") : "";
      buildMap();
      if (window.loadingHide) window.loadingHide();
    })
    .catch((err) => {
      console.error("河网库容数据加载失败", err);
      if (window.loadingHide) window.loadingHide();
    });
}

// ===== 地图浮卡 =====
function validCoord(v) {
  return v != null && v !== "" && !isNaN(Number(v)) && Number(v) !== 0;
}

// 片区名 → 内置中心点：用项目统一的 normalizeSlpName(去“吴淞江-”/蕴→蕰/trim) + 去空白 + 包含匹配
function findCenter(name) {
  if (!name) return null;
  const n = normalizeSlpName(name).replace(/[\s　]/g, "");
  for (const k in AREA_CENTER) {
    const kk = normalizeSlpName(k).replace(/[\s　]/g, "");
    if (kk === n || n.indexOf(kk) > -1 || kk.indexOf(n) > -1) return AREA_CENTER[k];
  }
  return null;
}

function buildMap() {
  const res = [];
  const missing = [];
  (listData.value || []).forEach((e) => {
    const name = String(e.slpName || "").trim();
    let lgtd, lttd;
    if (validCoord(e.lgtd) && validCoord(e.lttd)) {
      lgtd = Number(e.lgtd); lttd = Number(e.lttd); // 优先用接口返回的经纬度
    } else {
      const c = findCenter(name);
      if (c) { lgtd = c.lgtd; lttd = c.lttd; }      // 接口无坐标时用内置中心点兜底
      else { missing.push(name); return; }
    }
    // 纳雨量区间：距保证水位=恶劣elnyl~理想lxnyl；距警戒水位=恶劣eljnyl~理想lxjnyl
    const nylLow = curCompare.value === "bz" ? e.elnyl : e.eljnyl;
    const nylHigh = curCompare.value === "bz" ? e.lxnyl : e.lxjnyl;
    res.push({
      MC: name,
      lgtd, lttd,
      sw: f2(e.sw),
      maxz: f2(e.maxz),
      nylS: nylLow != null ? Number(nylLow).toFixed(1) : null,
      nylD: nylHigh != null ? Number(nylHigh).toFixed(1) : null,
      zkr: e.zbxsl != null ? Number(e.zbxsl).toFixed(1) : "—",
      txkr: e.ktxbxsl != null ? Number(e.ktxbxsl).toFixed(1) : "—",
      knr: e.bxsl != null ? Number(e.bxsl).toFixed(1) : "—",
      expand: name === "嘉宝北片",
    });
  });
  console.log("河网库容浮卡：接口", (listData.value || []).length, "条，绘制", res.length, "张；缺坐标：", missing.join("，") || "无");
  PointMark.addHNWKMark(res);
}

// ===== 交互 =====
function toggleDrop(key) {
  drop.value = drop.value === key ? "" : key;
}
function selectTime(v) {
  curType.value = v;
  drop.value = "";
  loadData();
}
function selectCompare(v) {
  curCompare.value = v;
  drop.value = "";
  // 对比类型改变浮卡纳雨量口径（保证/警戒），需重绘浮卡；表格列由 computed 自动刷新
  buildMap();
}
function switchAreatype(v) {
  if (areatype.value === v) return;
  areatype.value = v;
  drop.value = "";
  loadData();
}
function queryData() {
  drop.value = "";
  loadData();
}

onMounted(() => {
  $("#tabhnwk").addClass("swDivSelect");
  // 顶部“专题”保持高亮
  $("#m_shikZT").addClass("z-crtitem z-crt wow slideInUp link-item");
  setTimeout(() => {
    // 清理从【槽蓄量】切过来残留的浮卡（图层 + DOM 标签）与水系片区图层
    // 清理从【槽蓄量】切过来残留的浮卡（直接删 DOM 标签 + 清图层，不依赖 dojo require）
    try {
      document.querySelectorAll('.xsl-marker-container').forEach(function (el) { el.remove(); });
      var _m = window.myMap;
      var _l = _m && _m.getLayer ? _m.getLayer('addXSLMarkNew') : null;
      if (_l) _l.clear();
    } catch (e) { console.error("清理槽蓄量浮卡异常", e); }
    try { PointMark.removeRiverDistrictLayers(); } catch (e) { console.error("清理片区图层异常", e); }
    loadData();
  }, 300);
});

onUnmounted(() => {
  // 切路由时清除浮卡（直接删 DOM + 清图层，不依赖 dojo require）
  try {
    document.querySelectorAll('.hnwk-marker-container').forEach(function (el) { el.remove(); });
    var m = window.myMap;
    var lyr = m && m.getLayer ? m.getLayer('addHNWKMark') : null;
    if (lyr) lyr.clear();
  } catch (e) { console.error(e); }
});
</script>

<style scoped>
/* ===== 中上：时间 + 分区切换 ===== */
.hnwk-center-top {
  position: fixed;
  top: 150px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 120;
  display: flex;
  align-items: center;
  gap: 16px;
  font-family: 'Microsoft YaHei', sans-serif;
}
.tm-text {
  font-size: 22px;
  font-weight: 700;
  color: #ffd54f;
  letter-spacing: 1px;
  text-shadow: 0 0 10px rgba(255, 193, 7, 0.35);
}
.areatype-switch {
  display: flex;
  align-items: center;
  padding: 2px;
  background: rgba(5, 28, 50, 0.92);
  border: 1px solid rgba(0, 180, 210, 0.35);
  border-radius: 16px;
}
.at-item {
  padding: 4px 16px;
  font-size: 16px;
  color: #8899aa;
  border-radius: 14px;
  cursor: pointer;
  user-select: none;
  transition: all 0.15s;
}
.at-item.active {
  background: linear-gradient(180deg, rgba(0, 180, 210, 0.35), rgba(0, 140, 170, 0.35));
  color: #b2ebf2;
  box-shadow: 0 0 8px rgba(0, 200, 220, 0.4);
}

/* ===== 左侧：大陆片汇总 ===== */
.hnwk-summary {
  position: fixed;
  top: 150px;
  left: 1rem;
  z-index: 120;
  pointer-events: none;
}
.summary-box {
  width: 260px;
  background: linear-gradient(180deg, rgba(5, 28, 50, 0.95), rgba(2, 12, 25, 0.97));
  border: 1px solid rgba(0, 180, 210, 0.35);
  border-radius: 10px;
  padding: 12px 16px 14px;
  box-shadow: 0 0 20px rgba(0, 160, 180, 0.15);
}
.summary-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  color: #b2ebf2;
  font-weight: 600;
  margin-bottom: 8px;
  font-family: 'Microsoft YaHei', sans-serif;
}
.summary-info {
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  pointer-events: auto;
  margin-left: auto;
}
.info-icon { width: 20px; height: 20px; flex-shrink: 0; }
.info-tooltip {
  position: absolute;
  top: 26px;
  left: 0;
  right: auto;
  width: 380px;
  background: rgba(2, 12, 25, 0.98);
  border: 1px solid rgba(0, 180, 210, 0.35);
  border-radius: 6px;
  padding: 12px 14px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
  display: none;
  z-index: 200;
  color: #d5eef2;
  font-size: 15px;
  font-weight: normal;
  line-height: 1.7;
  text-align: left;
}
.summary-info:hover .info-tooltip { display: block; }
.info-item b { color: #4fc3f7; font-weight: 600; }
.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 34px;
  line-height: 34px;
  font-size: 16px;
  color: #9fb4c4;
  font-family: 'Microsoft YaHei', sans-serif;
}
.summary-val {
  color: #2cfffc;
  font-family: 'Consolas', monospace;
  font-size: 19px;
}
.summary-unit {
  color: #546e7a;
  font-size: 12px;
  margin-left: 4px;
  font-weight: 400;
}

/* ===== 右侧：可用库容计算（m-box 内控件条 + 通用 Table，风格与其它模块一致） ===== */
.hnwk-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(0, 180, 210, 0.18);
}
.hnwk-tbl-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
/* 表头允许换行，自动撑高（公共 Table 默认单行截断） */
.hnwk-tbl-wrap :deep(.m-table thead tr) {
  height: auto !important;
  min-height: 2.2rem;
  align-items: center;
}
.hnwk-tbl-wrap :deep(.m-table thead th) {
  min-width: 0;
  height: auto !important;
  padding: 4px 2px;
  line-height: 1.2 !important;
  white-space: normal !important;
  word-break: break-all;
  overflow: visible !important;
  text-overflow: clip !important;
}
.ctrl-label {
  font-size: 14px;
  color: #9fb4c4;
  white-space: nowrap;
}
.ctrl-select {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 104px;
  height: 28px;
  padding: 0 8px;
  background: rgba(2, 18, 34, 0.9);
  border: 1px solid rgba(0, 180, 210, 0.4);
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
  z-index: 300;
}
.ctrl-value { font-size: 14px; color: #4fd0e0; flex: 1; }
.arrow { font-style: normal; font-size: 11px; color: #4fc3f7; margin-left: 6px; }
.ctrl-drop {
  position: absolute;
  top: 32px;
  left: 0;
  min-width: 100%;
  background: rgba(2, 12, 25, 0.99);
  border: 1px solid rgba(0, 180, 210, 0.45);
  border-radius: 4px;
  padding: 4px 0;
  list-style: none;
  margin: 0;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6);
  z-index: 320;
}
.ctrl-drop li {
  padding: 6px 12px;
  font-size: 14px;
  color: #b0bec5;
  white-space: nowrap;
  cursor: pointer;
}
.ctrl-drop li:hover { background: rgba(0, 180, 210, 0.15); color: #b2ebf2; }
.ctrl-drop li.active { color: #4fd0e0; background: rgba(0, 180, 210, 0.1); }
.ctrl-btn {
  height: 28px;
  padding: 0 14px;
  font-size: 14px;
  color: #b2ebf2;
  background: rgba(0, 140, 170, 0.25);
  border: 1px solid rgba(0, 180, 210, 0.5);
  border-radius: 4px;
  cursor: pointer;
  font-family: 'Microsoft YaHei', sans-serif;
}
.ctrl-btn:hover { background: rgba(0, 180, 210, 0.4); }

/* 表格沿用通用 Table 组件样式（与其它模块一致） */

/* 下拉遮罩 */
.drop-overlay {
  position: fixed;
  inset: 0;
  z-index: 250;
}
</style>
