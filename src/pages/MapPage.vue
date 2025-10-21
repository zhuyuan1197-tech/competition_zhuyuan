<template>
  <div class="page">
    <div class="topbar">
      <button class="btn" @click="$router.push('/')" title="返回主页">← 返回</button>
      <div class="title">导航地图</div>
      <div class="spacer"></div>
      <button class="btn" @click="locate">定位到我</button>
      <button class="btn" @click="toggleMapStyle">{{ isNight ? '白天' : '夜间' }}</button>
    </div>
    <div ref="mapRef" class="map"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const mapRef = ref(null)
let map
let myPos = null
let driving = null
const isNight = ref(false)

const stations = ref([])
let renderedMarkers = []
let info = null
let rerenderTimer = null

const CLUSTER_THRESHOLD = 5

/* ---------- 主题切换 ---------- */
function toggleMapStyle () {
  if (!map) return
  isNight.value = !isNight.value
  const style = isNight.value ? 'amap://styles/dark' : 'amap://styles/normal'
  map.setMapStyle(style)
}

/* ---------- 距离计算（Haversine） ---------- */
const toRad = d => d * Math.PI / 180
function haversine(lat1, lng1, lat2, lng2){
  const R = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}
function getDistanceTo(s){
  if (!myPos) return null
  const plat = myPos.getLat ? myPos.getLat() : myPos.lat
  const plng = myPos.getLng ? myPos.getLng() : myPos.lng
  return haversine(plat, plng, s.lat, s.lng)
}
function fmtDist(m){
  if (m == null) return '定位后显示'
  return m < 1000 ? `${m} m` : `${(m/1000).toFixed(2)} km`
}

/* ---------- 单点 & 聚合 UI ---------- */
function pinIcon(color = '#3ba55d') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">
    <defs><filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.3"/></filter></defs>
    <g filter="url(#shadow)">
      <path d="M14 34c-4.5-6.6-11-12.4-11-19.2C3 7 7.9 2 14 2s11 5 11 12.8C25 21.6 18.5 27.4 14 34z" fill="${color}"/>
      <circle cx="14" cy="14" r="5.8" fill="#fff"/>
      <circle cx="14" cy="14" r="3.5" fill="${color}"/>
    </g></svg>`
  return new AMap.Icon({
    image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    size: new AMap.Size(28,36), imageSize: new AMap.Size(28,36)
  })
}
function clusterBubble(count, color){
  const div = document.createElement('div')
  div.className = 'cluster-bubble'
  div.style.background = color
  div.innerHTML = `<span>${count}</span>`
  return div
}
function infoHtml(s){
  const d = getDistanceTo(s)
  return `
    <div style="font-size:14px;line-height:1.5;">
      <b>${s.stationName}</b><br/>
      地址：${s.address}<br/>
      营业：${s.openTime}<br/>
      价格：¥${s.electricityPrice}/kWh（电） + ¥${s.servicePrice}/kWh（服） = <b>¥${s.totalCostPrice}/kWh</b><br/>
      快充：${s.quickAvailableNum}/${s.quickChargeNum} | 慢充：${s.slowAvailableNum}/${s.slowChargeNum}<br/>
      距离：${fmtDist(d)}<br/>
      <div style="margin-top:6px;">
        <button id="go-btn" style="padding:4px 10px;border:0;border-radius:6px;background:#2d8cf0;color:#fff;cursor:pointer;">驾车前往</button>
      </div>
    </div>`
}
function gotoRoute(destLngLat){
  if (!myPos) { alert('请先点击“定位到我”'); return }
  if (!driving) driving = new AMap.Driving({ map, policy: AMap.DrivingPolicy.LEAST_TIME, showTraffic: false })
  driving.clear()
  driving.search(myPos, destLngLat)
}

/* ---------- 自定义聚合 ---------- */
function gridSizePx(){
  const z = map.getZoom() || 11
  if (z >= 17) return 40
  if (z >= 15) return 60
  if (z >= 13) return 80
  return 100
}
function renderClusters(){
  if (!map || !stations.value.length) return

  // 清理旧标记
  if (renderedMarkers.length) {
    map.remove(renderedMarkers)
    renderedMarkers = []
  }
  if (!info) info = new AMap.InfoWindow({ offset: new AMap.Pixel(0, -24) })

  // 只聚合视窗内点
  const bounds = map.getBounds()
  const pad = 0.02 // 经纬度小扩展，避免边缘闪烁
  const sw = bounds.getSouthWest(), ne = bounds.getNorthEast()
  const minLng = sw.lng - pad, minLat = sw.lat - pad, maxLng = ne.lng + pad, maxLat = ne.lat + pad

  const visible = stations.value.filter(s => (
    s.lng >= minLng && s.lng <= maxLng && s.lat >= minLat && s.lat <= maxLat
  ))

  // 网格分桶（基于容器像素）
  const g = gridSizePx()
  const buckets = new Map()

  for (let i = 0; i < visible.length; i++){
    const s = visible[i]
    const px = map.lngLatToContainer([s.lng, s.lat])
    const key = `${Math.floor(px.x / g)}_${Math.floor(px.y / g)}`
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push({ s, px })
  }

  // 逐桶生成 marker
  buckets.forEach(group => {
    if (group.length > CLUSTER_THRESHOLD) {
      let sx = 0, sy = 0
      group.forEach(({px}) => { sx += px.x; sy += px.y })
      const cx = sx / group.length, cy = sy / group.length
      const centerLL = map.containerToLngLat(new AMap.Pixel(cx, cy))

      // 聚合颜色：有可用枪,绿；否则有枪,橙；否则灰
      let avail = 0, total = 0
      group.forEach(({s}) => {
        avail += (s.quickAvailableNum||0) + (s.slowAvailableNum||0)
        total += (s.quickChargeNum||0) + (s.slowChargeNum||0)
      })
      const color = avail > 0 ? '#10b981' : (total > 0 ? '#f59e0b' : '#9ca3af')

      const clusterMarker = new AMap.Marker({
        position: centerLL,
        content: clusterBubble(group.length, color),
        offset: new AMap.Pixel(-20, -20),
        clickable: true
      })
      clusterMarker.on('click', () => {
        const nextZoom = Math.min((map.getZoom() || 11) + 2, 19)
        map.setZoomAndCenter(nextZoom, centerLL)
      })
      renderedMarkers.push(clusterMarker)
    } else {
      // 全部散点渲染
      group.forEach(({s}) => {
        const color = (s.quickAvailableNum > 0 || s.slowAvailableNum > 0) ? '#00b578'
                    : ((s.quickChargeNum + s.slowChargeNum) > 0 ? '#ff8f1f' : '#9e9e9e')
        const m = new AMap.Marker({
          position: [s.lng, s.lat],
          icon: pinIcon(color),
          offset: new AMap.Pixel(-14, -36),
          clickable: true,
          extData: s
        })
        m.on('click', () => {
          info.setContent(infoHtml(s))
          info.open(map, m.getPosition())
          setTimeout(() => {
            const btn = document.getElementById('go-btn')
            if (btn) btn.onclick = () => gotoRoute(m.getPosition())
          }, 0)
        })
        renderedMarkers.push(m)
      })
    }
  })

  if (renderedMarkers.length) map.add(renderedMarkers)
}

function scheduleRender(){
  if (rerenderTimer) clearTimeout(rerenderTimer)
  rerenderTimer = setTimeout(renderClusters, 120)
}

/* ---------- 定位 / 数据加载 ---------- */
function locate () {
  AMap.plugin('AMap.Geolocation', () => {
    const geo = new AMap.Geolocation({ enableHighAccuracy: true, timeout: 8000 })
    geo.getCurrentPosition((status, result) => {
      if (status === 'complete' && result.position) {
        myPos = result.position
        new AMap.Marker({
          map, position: myPos,
          icon: new AMap.Icon({
            image: 'https://webapi.amap.com/theme/v1.3/markers/n/mark_b.png',
            size: new AMap.Size(19,33), imageSize: new AMap.Size(19,33)
          })
        })
        map.setCenter(myPos)
        scheduleRender()
      } else alert('定位失败，请检查浏览器权限。')
    })
  })
}

async function loadData(){
  const res = await fetch('/mock/station_list_mock.json')
  const data = await res.json()
  stations.value = Array.isArray(data?.stationList) ? data.stationList : []
}

onMounted(async () => {
  map = new AMap.Map(mapRef.value, {
    zoom: 11, center: [117.282699, 31.86157],
    viewMode: '3D', mapStyle: 'amap://styles/normal'
  })
  await loadData()
  renderClusters()

  map.on('zoomend', scheduleRender)
  map.on('moveend', scheduleRender)
  map.on('resize', scheduleRender)
})

onUnmounted(() => {
  if (rerenderTimer) clearTimeout(rerenderTimer)
  if (renderedMarkers.length) map.remove(renderedMarkers)
})
</script>

<style>
.page{ height:100vh; }
.map{ width:100%; height:100%; }
.topbar{
  position:absolute; z-index:10; left:12px; right:12px; top:12px;
  display:flex; align-items:center; gap:8px; padding:8px 12px;
  background:#ffffffcc; backdrop-filter:saturate(150%) blur(8px);
  border:1px solid #e5e7eb; border-radius:12px;
}
.title{ font-weight:800; color:#111827; }
.spacer{ flex:1; }
.btn{ background:#2563eb; color:#fff; border:0; padding:6px 12px; border-radius:8px; cursor:pointer; }
.btn:active{ transform:scale(.98); }

/* 聚合气泡 */
.cluster-bubble{
  width:40px; height:40px; border-radius:999px; color:#fff;
  display:flex; align-items:center; justify-content:center;
  box-shadow:0 8px 22px rgba(0,0,0,.18); font-weight:900; user-select:none;
  border:2px solid rgba(255,255,255,.9);
}
.cluster-bubble span{ transform: translateY(1px); }
</style>
