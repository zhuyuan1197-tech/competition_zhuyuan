import { createRouter, createWebHistory } from 'vue-router'
import Home from './pages/Home.vue'
import MapPage from './pages/MapPage.vue'
const routes = [
  { path: '/', component: Home },
  { path: '/map', component: MapPage }
]
export default createRouter({ history: createWebHistory(), routes })
