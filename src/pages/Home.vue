<template>
  <div class="home">
    <header class="nav">
      <div class="brand">智能充电</div>
      <nav class="menu">
        <a class="active" @click.prevent="$router.push('/')">首页</a>
        <a @click.prevent="toast('我的积分')">我的积分</a>
        <a @click.prevent="toast('我的订单')">我的订单</a>
        <a @click.prevent="toast('常见问题')">常见问题</a>
        <a @click.prevent="toast('关于我们')">关于我们</a>
        <a @click.prevent="showLogin=true">登录</a>
      </nav>
    </header>

    <section class="hero">
      <h1 class="hero-title">智能充电地图</h1>
      <p class="hero-sub">实时查看城市充电站分布，快速导航到附近充电桩</p>
      <div class="hero-ctas">
        <button class="pill ghost" @click="$router.push('/map')">🧭 查看地图</button>
      </div>
      <div class="hero-stats">
        <div class="stat"><div class="num">50K+</div><div class="label">充电桩</div></div>
        <div class="stat"><div class="num">500+</div><div class="label">充电站</div></div>
        <div class="stat"><div class="num">100K+</div><div class="label">用户</div></div>
      </div>
    </section>

    <div v-if="showLogin" class="modal-mask" @click.self="showLogin=false">
      <div class="modal">
        <div class="modal-title">账号登录</div>
        <div class="form">
          <input v-model="form.username" placeholder="账号 / 手机号" />
          <input v-model="form.password" type="password" placeholder="密码" />
        </div>
        <div class="modal-actions">
          <button class="btn primary" @click="submitLogin">登录</button>
          <button class="btn" @click="showLogin=false">取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const showLogin = ref(false)
const form = ref({ username: '', password: '' })
function toast(t){ alert(t + '：功能开发中（示例）') }
function submitLogin(){
  if(!form.value.username || !form.value.password){ alert('请输入账号和密码'); return }
  alert('登录成功（模拟）：' + form.value.username); showLogin.value=false
}
</script>

<style>
.nav{ position: sticky; top:0; z-index:30; display:flex; align-items:center; justify-content:space-between; gap:18px; padding:10px 16px; background:#fff; border-bottom:1px solid var(--border); }
.brand{ font-weight:900; color:var(--brand); letter-spacing:.5px; margin-right:4px; }
.menu{ display:flex; gap:24px; flex-wrap:wrap; }
.menu a{ color:#111827; text-decoration:none; font-weight:700; padding:6px 2px; border-bottom:2px solid transparent; cursor:pointer;}
.menu a:hover{ color:var(--brand); }
.menu a.active{ color:var(--brand); border-bottom-color:var(--brand); }

.hero{ background: linear-gradient(135deg, #6385ff, #6f59d9); color:#fff; text-align:center; padding:72px 16px 56px; }
.hero-title{ font-size:46px; font-weight:900; margin:0 0 12px; }
.hero-sub{ margin:0 auto 22px; max-width:820px; opacity:.95; font-size:18px; }
.hero-ctas{ display:flex; justify-content:center; gap:14px; margin-bottom:24px; }
.pill{ border:0; border-radius:999px; padding:14px 22px; font-size:16px; font-weight:800; cursor:pointer; background:#3b82f6; color:#fff; }
.pill.ghost{ background:transparent; color:#fff; border:2px solid #cfe0ff; }
.hero-stats{ display:flex; justify-content:center; gap:60px; margin-top:10px; flex-wrap:wrap; }
.stat{ min-width:120px; }
.num{ font-weight:900; font-size:34px; line-height:1.1; }
.label{ opacity:.95; margin-top:6px; }

.modal-mask{ position:fixed; inset:0; background:rgba(0,0,0,.4); display:flex; align-items:center; justify-content:center; z-index:1000; }
.modal{ width:360px; background:#fff; color:#111; border:1px solid var(--border); border-radius:12px; padding:16px; }
.modal-title{ font-weight:900; margin-bottom:10px; }
.form{ display:grid; gap:10px; margin:12px 0; }
.form input{ background:#fff; border:1px solid #d1d5db; color:#111; padding:10px; border-radius:8px; outline:none; }
.form input:focus{ border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.12); }
.btn{ background:#f3f4f6; color:#111; border:1px solid var(--border); padding:8px 12px; border-radius:8px; cursor:pointer; }
.btn.primary{ background:#2563eb; border-color:#2563eb; color:#fff; }
</style>
