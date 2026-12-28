<template>
  <div class="host-status-page q-pa-md">
    <!-- پس‌زمینه متحرک -->
    <div class="dreamy-background">
      <div class="aurora aurora-one" />
      <div class="aurora aurora-two" />
      <div class="aurora aurora-three" />
      <div class="grid-pattern" />
    </div>

    <!-- هدر وضعیت کلی (مشابه بنر ادمین) -->
    <q-card
      class="banner-command-card q-mb-lg"
      :class="overallStatus.cardClass">
      <div class="command-card-noise" />
      <div class="command-scanline" />

      <q-card-section class="banner-inner">
        <div class="row items-center justify-between q-col-gutter-md">
          <!-- بخش راست: حلقه متحرک وضعیت + عنوان و اطلاعات واقعی -->
          <div class="col-12 col-lg-auto">
            <div class="row items-center no-wrap q-gutter-x-md">
              <!-- حلقه متحرک وضعیت سلامت سرور -->
              <div class="banner-icon-display">
                <div class="icon-orbit-ring" />
                <div class="icon-ring-pulse" />
                <q-spinner-orbit
                  v-if="loading"
                  size="28px"
                  color="teal-3" />
                <q-icon
                  v-else
                  :name="overallStatus.icon"
                  size="26px"
                  class="center-status-icon" />
                <span class="icon-status-sub">{{ overallStatus.shortLabel }}</span>
              </div>

              <!-- عنوان و متریک‌های کاربردی -->
              <div class="banner-meta">
                <div class="banner-eyebrow">
                  <q-icon
                    name="monitor_heart"
                    size="14px" />
                  <span>پایش سلامت سرور و هاست</span>
                </div>

                <h1 class="banner-title">
                  وضعیت سلامت و پایداری هاست
                </h1>

                <div class="banner-info-pills row wrap items-center q-gutter-xs">
                  <div class="banner-mini-row">
                    <q-icon
                      name="calendar_today"
                      size="12px"
                      class="row-icon" />
                    <span class="row-value">{{ todayLabel }}</span>
                  </div>

                  <div class="banner-mini-row">
                    <span class="live-pulse-dot" />
                    <span class="row-label">پاسخ API:</span>
                    <span
                      v-if="responseTime !== null"
                      class="row-value text-mono"
                      dir="ltr">
                      {{ responseTime }} ms
                    </span>
                    <q-spinner
                      v-else
                      size="11px"
                      color="teal-3" />
                    <q-tooltip class="bg-dark text-caption">
                      {{ serverHealthLabel }}
                    </q-tooltip>
                  </div>

                  <div
                    v-if="!loading && !errorMessage && totalServices > 0"
                    class="banner-mini-row"
                    :class="hasIssues ? 'mini-row--alert' : 'mini-row--ok'">
                    <q-icon
                      :name="hasIssues ? 'warning_amber' : 'verified'"
                      size="13px"
                      class="row-icon" />
                    <span class="row-value">
                      {{ hasIssues ? `${issueResults.length} سرویس نیازمند اقدام فوری` : `تمام ${totalServices} سرویس پایدار` }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- بخش چپ: دکمه‌های عملیاتی ادمین -->
          <div class="col-12 col-lg-auto">
            <div class="banner-actions row wrap items-center justify-end q-gutter-xs">
              <q-btn
                unelevated
                no-caps
                icon="refresh"
                label="بروزرسانی وضعیت"
                :loading="loading"
                class="cyber-action-btn btn-refresh"
                @click="loadHealth(false)">
                <q-tooltip class="bg-dark text-caption">
                  بروزرسانی وضعیت سلامت سرویس‌های سرور
                </q-tooltip>
              </q-btn>

              <q-btn
                unelevated
                no-caps
                icon="sync"
                label="اسکن مجدد دیسک"
                :loading="loading"
                class="cyber-action-btn btn-rescan"
                @click="loadHealth(true)">
                <q-tooltip class="bg-dark text-caption">
                  پاک کردن کش ۲ ساعته حجم دیسک و محاسبه مجدد
                </q-tooltip>
              </q-btn>

              <q-btn
                unelevated
                no-caps
                icon="bolt"
                label="بهینه‌سازی کش"
                :loading="optimizing"
                class="cyber-action-btn btn-optimize"
                @click="handleOptimize">
                <q-tooltip class="bg-dark text-caption">
                  بهینه‌سازی کش و کانفیگ لاراول (Optimize)
                </q-tooltip>
              </q-btn>

              <q-btn
                unelevated
                no-caps
                icon="delete_sweep"
                label="پاکسازی فایل‌های موقت"
                :loading="clearingTemp"
                class="cyber-action-btn btn-clear-temp"
                @click="confirmClearTempUploads">
                <q-tooltip class="bg-dark text-caption">
                  حذف تمام فایل‌های مسیر storage/app/temp_uploads
                </q-tooltip>
              </q-btn>
            </div>
          </div>
        </div>

        <!-- نوار هشدارهای سیستمی در هدر -->
        <transition name="fade">
          <div
            v-if="!errorMessage && hasIssues"
            class="header-alert-strip q-mt-md">
            <div class="row items-start no-wrap q-gutter-x-sm">
              <q-icon
                name="warning_amber"
                size="20px"
                class="alert-strip-icon q-mt-xs" />

              <div class="col">
                <div class="alert-strip-title">
                  تعداد {{ issueResults.length }} هشدار سیستمی گزارش شده است:
                </div>

                <div class="issue-chips row wrap q-gutter-xs q-mt-xs">
                  <span
                    v-for="issue in issueResults"
                    :key="issue.name"
                    class="issue-chip">
                    <strong>{{ issue.label }}:</strong>
                    {{ issue.shortSummary || issue.notificationMessage }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </transition>
      </q-card-section>
    </q-card>

    <!-- پنل کارت‌های مانیتورینگ -->
    <section class="health-panel">
      <!-- بنر خطای ارتباط با API -->
      <transition name="fade">
        <div
          v-if="errorMessage"
          class="health-alert-box alert-error q-pa-md q-mb-md">
          <div class="row items-center no-wrap">
            <div class="alert-icon-wrap q-mr-md">
              <q-icon
                name="error_outline"
                size="24px" />
            </div>
            <div class="col">
              <div class="text-subtitle2 text-weight-bolder text-negative">
                {{ errorMessage }}
              </div>
            </div>
            <q-btn
              unelevated
              rounded
              color="negative"
              label="تلاش مجدد"
              icon-right="refresh"
              :loading="loading"
              @click="loadHealth(false)" />
          </div>
        </div>
      </transition>

      <!-- لیست کارت‌های مانیتورینگ -->
      <div class="row q-col-gutter-lg q-mb-lg">
        <!-- اسکلتون و لودینگ کارت‌ها -->
        <template v-if="loading">
          <div
            v-for="index in 6"
            :key="`health-loading-${index}`"
            class="col-12 col-md-6 col-lg-4">
            <div class="command-card health-loading-card">
              <div class="command-card-noise" />
              <div class="command-scanline" />
              <q-spinner-orbit
                color="deep-purple-3"
                size="50px" />
              <span class="loading-text">در حال پایش و سنجش سلامت سرویس‌ها...</span>
            </div>
          </div>
        </template>

        <!-- کارت‌های اصلی پس از بارگذاری -->
        <template v-else>
          <div
            v-for="check in sortedCheckResults"
            :key="check.name"
            class="col-12 col-md-6 col-lg-4">
            <div
              class="command-card"
              :class="[
                checkThemeClass(check.status, check.name),
                { 'is-critical': check.status === 'failed' || check.status === 'crashed' }
              ]">
              <div class="command-card-noise" />
              <div class="command-scanline" />

              <!-- هدر کارت -->
              <div class="command-head">
                <div class="row items-center no-wrap q-gutter-xs">
                  <span class="command-tag">{{ check.name }}</span>
                  <span
                    v-if="check.status !== 'ok'"
                    class="pulse-indicator" />
                </div>
                <q-badge
                  class="fancy-badge"
                  :class="statusBadgeClass(check.status)">
                  {{ statusLabel(check.status) }}
                </q-badge>
              </div>

              <!-- بدنه کارت: گیج درصدی یا آیکون ۸۸ پیکسلی متناسب با سرویس -->
              <div class="command-body">
                <!-- حالت اول: سرویس‌های دارای درصد یا حجم (OPcache و Disk) -->
                <q-circular-progress
                  v-if="isGaugeMetric(check.name)"
                  :value="getMetricProgress(check)"
                  size="88px"
                  :thickness="0.12"
                  :color="statusColor(check.status)"
                  track-color="blue-grey-10"
                  class="command-gauge">
                  <div class="gauge-inner">
                    <span class="gauge-percentage-value ltr-num">{{ Math.round(getMetricProgress(check)) }}%</span>
                    <span class="gauge-status-label">{{ statusLabel(check.status) }}</span>
                  </div>
                </q-circular-progress>

                <!-- حالت دوم: سرویس‌های منطقی/وضعیتی -->
                <div
                  v-else
                  class="command-icon-display"
                  :class="`icon-display-${check.status}`">
                  <div class="icon-ring-pulse" />
                  <q-icon
                    :name="serviceIcon(check.name)"
                    size="40px"
                    :color="statusColor(check.status)" />
                  <span
                    class="icon-status-sub"
                    :class="`text-${statusColor(check.status)}`">
                    {{ statusLabel(check.status) }}
                  </span>
                </div>

                <!-- مشخصات و مقادیر متنی -->
                <div class="command-legend">
                  <div class="legend-title">
                    <q-icon
                      :name="serviceIcon(check.name)"
                      size="16px" />
                    <span>{{ check.label }}</span>
                  </div>

                  <!-- مقادیر متادیتا در صورت وجود -->
                  <div
                    v-if="metaItems(check.meta).length > 0"
                    class="legend-rows">
                    <div
                      v-for="item in metaItems(check.meta)"
                      :key="item.key"
                      class="mini-row">
                      <span class="row-label">{{ item.label }}</span>
                      <strong class="row-value ltr-num">{{ item.value }}</strong>
                    </div>
                  </div>

                  <!-- خلاصه استاندارد برای مواردی که متادیتا ندارند -->
                  <div
                    v-else
                    class="summary-container">
                    <span class="summary-title">خلاصه وضعیت:</span>
                    <span class="summary-text ltr-num">{{ check.shortSummary || '—' }}</span>
                  </div>
                </div>
              </div>

              <!-- بخش اختصاصی پیام هشدار/خطای سرور روی همان کارت -->
              <div
                v-if="check.notificationMessage"
                class="issue-notification-box"
                :class="`box-${check.status}`">
                <div class="notification-header">
                  <q-icon
                    name="report_problem"
                    size="14px" />
                  <span>پیام رخداد سرور</span>
                </div>
                <div class="notification-body ltr-text">
                  {{ check.notificationMessage }}
                </div>
              </div>

              <div class="command-footer-dots">
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- فوتر آخرین تاریخ همگام‌سازی -->
      <div
        v-if="health && !loading"
        class="health-checked-at row items-center justify-between">
        <span>آخرین گزارش سیستم: {{ formatFinishedAt(health.finishedAt) }}</span>
        <span class="total-count-badge">تعداد سرویس‌های فعال: {{ totalServices }}</span>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar'
import { computed, onMounted, ref } from 'vue'
import HostHealthAPI, {
  type HealthCheckResponse,
  type HealthCheckStatus,
  type StoredCheckResult
} from 'src/repositories/hostHealth'

interface MetaItem {
  key: string
  label: string
  value: string
}

const $q = useQuasar()
const hostHealthAPI = new HostHealthAPI()

const health = ref<HealthCheckResponse | null>(null)
const loading = ref(true)
const optimizing = ref(false)
const clearingTemp = ref(false)
const responseTime = ref<number | null>(null)
const errorMessage = ref('')

const totalServices = computed(() => health.value?.storedCheckResults.length ?? 0)

const issueResults = computed(() => {
  return health.value?.storedCheckResults.filter((check) => check.status !== 'ok') ?? []
})

const hasIssues = computed(() => issueResults.value.length > 0)

const todayLabel = computed(() =>
  new Intl.DateTimeFormat('fa-IR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(new Date())
)

const serverHealthLabel = computed(() => {
  if (responseTime.value === null) return 'در حال سنجش زمان پاسخ‌گویی...'
  if (responseTime.value <= 250) return 'سرعت پاسخ‌دهی API عالی است'
  if (responseTime.value <= 700) return 'سرعت پاسخ‌دهی API پایدار است'
  return 'زمان پاسخ‌دهی API کندتر از حد معمول است'
})

const overallStatus = computed(() => {
  if (loading.value) {
    return {
      shortLabel: 'پایش...',
      icon: 'sync',
      cardClass: 'theme-pending'
    }
  }

  if (errorMessage.value) {
    return {
      shortLabel: 'خطای ارتباط',
      icon: 'error_outline',
      cardClass: 'theme-danger'
    }
  }

  if (hasIssues.value) {
    return {
      shortLabel: `${issueResults.value.length} هشدار`,
      icon: 'warning_amber',
      cardClass: 'theme-warning'
    }
  }

  return {
    shortLabel: 'عملیاتی / سالم',
    icon: 'verified_user',
    cardClass: 'theme-healthy'
  }
})

// مرتب‌سازی برای اینکه کارت‌های دارای خطا همیشه اول نمایش داده شوند
const sortedCheckResults = computed<StoredCheckResult[]>(() => {
  if (!health.value?.storedCheckResults) return []
  return [...health.value.storedCheckResults].sort((a, b) => {
    const priority = { crashed: 0, failed: 1, warning: 2, ok: 3 }
    return priority[a.status] - priority[b.status]
  })
})

const metaLabels: Record<string, string> = {
  enabled: 'وضعیت',
  hit_rate: 'نرخ موفقیت (Hit Rate)',
  memory_used_mb: 'حافظه اختصاص‌یافته',
  cached_scripts: 'اسکریپت‌های کش‌شده',
  disk_space_used_percentage: 'درصد اشغال دیسک',
  connection_name: 'نام اتصال DB',
  database_name: 'نام دیتابیس',
  latency_ms: 'تاخیر پینگ',
  domain: 'دامنه بررسی‌شده',
  days_until_expiration: 'روزهای باقی‌مانده',
  actual: 'مقدار فعلی',
  expected: 'مقدار مورد انتظار',
  config_cached: 'کش کانفیگ',
  routes_cached: 'کش روت‌ها',
  free_gb: 'فضای آزاد (GB)',
  used_gb: 'مصرف‌شده (GB)',
  total_gb: 'سهمیه کل (GB)',
  size_mb: 'حجم دیتابیس',
  version: 'نسخه سرویس'
}

function isGaugeMetric (name: string): boolean {
  return name === 'UsedDiskSpace' || name === 'Opcache'
}

function getMetricProgress (check: StoredCheckResult): number {
  const meta = (check.meta || {}) as Record<string, unknown>
  if (check.name === 'UsedDiskSpace') {
    return Number(meta.disk_space_used_percentage ?? 0)
  }
  if (check.name === 'Opcache') {
    return Number(meta.hit_rate ?? 0)
  }
  return check.status === 'ok' ? 100 : (check.status === 'warning' ? 50 : 15)
}

async function loadHealth (forceRefresh = false) {
  loading.value = true
  errorMessage.value = ''
  responseTime.value = null
  const requestStartedAt = performance.now()

  try {
    health.value = await hostHealthAPI.getHealth(forceRefresh)
  } catch (error) {
    console.error('Error loading host health:', error)
    health.value = null
    errorMessage.value = 'دریافت گزارش وضعیت سلامت هاست با خطا مواجه شد. لطفاً ارتباط با سرور را بررسی کنید.'
  } finally {
    responseTime.value = Math.max(1, Math.round(performance.now() - requestStartedAt))
    loading.value = false
  }
}

function handleOptimize () {
  $q.dialog({
    title: 'تأیید بهینه‌سازی سیستم',
    message: 'آیا می‌خواهید کش‌های Route، Config، View و Event مجدداً ساخته و بهینه‌سازی شوند؟',
    cancel: {
      label: 'انصراف',
      flat: true,
      color: 'grey-7'
    },
    ok: {
      label: 'شروع Optimize',
      color: 'amber-9',
      unelevated: true
    },
    persistent: true
  }).onOk(async () => {
    optimizing.value = true
    try {
      const res = await hostHealthAPI.runOptimize()

      $q.notify({
        type: 'positive',
        message: res.message || 'سیستم با موفقیت بهینه‌سازی شد!',
        caption: 'کانفیگ، روت‌ها و ویوها کش شدند.',
        icon: 'check_circle',
        position: 'top'
      })

      await loadHealth(false)
    } catch (error: any) {
      $q.notify({
        type: 'negative',
        message: 'خطا در بهینه‌سازی سرور!',
        caption: error?.response?.data?.message || error?.message,
        icon: 'report_problem',
        position: 'top'
      })
    } finally {
      optimizing.value = false
    }
  })
}

function confirmClearTempUploads () {
  $q.dialog({
    title: 'تأیید پاکسازی فایل‌های موقت',
    message: 'آیا مطمئن هستید که می‌خواهید تمام فایل‌ها و پوشه‌های مسیر storage/app/temp_uploads را حذف کنید؟',
    cancel: {
      label: 'انصراف',
      flat: true,
      color: 'grey-7'
    },
    ok: {
      label: 'بله، پاکسازی شود',
      color: 'deep-orange',
      unelevated: true
    },
    persistent: true
  }).onOk(async () => {
    clearingTemp.value = true
    try {
      const res = await hostHealthAPI.clearTempUploads()
      $q.notify({
        type: 'positive',
        message: res.message || 'فایل‌های موقت با موفقیت پاکسازی شدند.',
        icon: 'check_circle',
        position: 'top'
      })
      await loadHealth(false)
    } catch (error: any) {
      $q.notify({
        type: 'negative',
        message: 'خطا در پاکسازی فایل‌های موقت!',
        caption: error?.response?.data?.message || error?.message,
        icon: 'report_problem',
        position: 'top'
      })
    } finally {
      clearingTemp.value = false
    }
  })
}

function checkThemeClass (status: HealthCheckStatus, name: string) {
  if (status === 'failed' || status === 'crashed') return 'card-alert-failed'
  if (status === 'warning') return 'card-alert-warning'

  if (name.includes('Opcache')) return 'card-opcache'
  if (name.includes('Database')) return 'card-db'
  if (name.includes('Disk')) return 'card-disk'
  return 'card-default'
}

function serviceIcon (name: string) {
  switch (name) {
    case 'UsedDiskSpace': return 'storage'
    case 'Database': return 'dns'
    case 'DebugMode': return 'bug_report'
    case 'OptimizedApp': return 'rocket_launch'
    case 'Opcache': return 'memory'
    case 'DatabasePing': return 'speed'
    case 'SslCertificate': return 'lock'
    default: return 'developer_board'
  }
}

function statusBadgeClass (status: HealthCheckStatus) {
  if (status === 'ok') return 'badge-on'
  if (status === 'warning') return 'badge-warn'
  return 'badge-off'
}

function statusLabel (status: HealthCheckStatus) {
  return {
    ok: 'عملیاتی / سالم',
    warning: 'هشدار',
    failed: 'خطا / ناموفق',
    crashed: 'متوقف‌شده'
  }[status]
}

function statusColor (status: HealthCheckStatus) {
  if (status === 'ok') return 'teal-4'
  if (status === 'warning') return 'amber-5'
  return 'red-5'
}

function metaItems (meta: unknown): MetaItem[] {
  if (!meta || Array.isArray(meta) || typeof meta !== 'object') {
    return []
  }

  return Object.entries(meta as Record<string, unknown>)
    .slice(0, 4)
    .map(([key, value]) => ({
      key,
      label: metaLabels[key] ?? key.replaceAll('_', ' '),
      value: formatMetaValue(key, value)
    }))
}

function formatMetaValue (key: string, value: unknown) {
  if (typeof value === 'boolean') return value ? 'فعال (true)' : 'غیرفعال (false)'
  if (typeof value === 'number') {
    const localizedValue = value.toLocaleString('fa-IR')
    if (key.includes('percentage') || key.includes('rate')) return `${localizedValue}٪`
    if (key.includes('_mb')) return `${localizedValue} MB`
    if (key.includes('latency') || key.includes('ms')) return `${value} ms`
    if (key.includes('days')) return `${localizedValue} روز`
    return localizedValue
  }
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

function formatFinishedAt (value: string) {
  if (!value) return '—'
  return new Date(value).toLocaleString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
}

onMounted(() => loadHealth(false))
</script>

<style scoped lang="scss">
$violet: #7657f5;
$ink: #16152d;
$danger-color: #ef4444;

.host-status-page {
  position: relative;
  min-height: calc(100vh - 80px);
  isolation: isolate;
}

.dreamy-background {
  position: fixed;
  inset: 0;
  z-index: -2;
  overflow: hidden;
  pointer-events: none;
  background:
    radial-gradient(circle at 12% 15%, rgba(167, 139, 250, 0.2), transparent 28%),
    radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.18), transparent 28%),
    linear-gradient(135deg, #f8f7ff 0%, #f4f8ff 48%, #fff5fa 100%);
}

.grid-pattern {
  position: absolute;
  inset: 0;
  opacity: 0.38;
  background-image:
    linear-gradient(rgba(118, 87, 245, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(118, 87, 245, 0.06) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: linear-gradient(to bottom, black, transparent 85%);
}

.aurora {
  position: absolute;
  width: 420px;
  height: 420px;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.42;
}

.aurora-one {
  top: -160px;
  right: -80px;
  background: #c4b5fd;
}

.aurora-two {
  bottom: -180px;
  left: 8%;
  background: #93c5fd;
}

.aurora-three {
  top: 36%;
  left: 48%;
  background: #f9a8d4;
}

.banner-command-card {
  --neon: #2dd4bf;
  position: relative;
  overflow: hidden;
  border-radius: 24px;
  color: #e2e8f0;
  background: linear-gradient(145deg, #181534 0%, #1f1943 55%, #131c36 100%);
  border: 1px solid rgba(148, 163, 184, 0.16);
  box-shadow:
    0 20px 45px -18px rgba(15, 10, 45, 0.65),
    0 0 0 1px rgba(255, 255, 255, 0.05) inset;
  isolation: isolate;
}

.theme-pending {
  --neon: #818cf8;
}

.theme-warning {
  --neon: #f59e0b;
  border-color: rgba(245, 158, 11, 0.4);
  background: linear-gradient(145deg, #251a1a 0%, #221936 55%, #14192e 100%);
}

.theme-danger {
  --neon: #ef4444;
  border-color: rgba(239, 68, 68, 0.45);
  background: linear-gradient(145deg, #2a1222 0%, #20132b 55%, #151026 100%);
}

.banner-inner {
  position: relative;
  z-index: 2;
  padding: 18px 22px;
}

.banner-icon-display {
  position: relative;
  flex-shrink: 0;
  width: 82px;
  height: 82px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at center, rgba(45, 212, 191, 0.12) 0%, rgba(15, 23, 42, 0.74) 100%);
  box-shadow:
    0 0 18px rgba(15, 23, 42, 0.45),
    inset 0 0 14px rgba(255, 255, 255, 0.04);
  color: var(--neon);

  .icon-orbit-ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 2px dashed var(--neon);
    opacity: 0.55;
    animation: orbitSpin 18s linear infinite;
    pointer-events: none;
  }

  .icon-ring-pulse {
    position: absolute;
    inset: -5px;
    border-radius: 50%;
    border: 1px solid var(--neon);
    opacity: 0.25;
    animation: ringPulse 2.6s ease-out infinite;
    pointer-events: none;
  }

  .center-status-icon {
    filter: drop-shadow(0 0 8px var(--neon));
  }

  .icon-status-sub {
    font-size: 8.5px;
    font-weight: 800;
    margin-top: 3px;
    color: #f1f5f9;
    opacity: 0.92;
  }
}

.banner-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  color: rgba(226, 232, 240, 0.65);
  margin-bottom: 2px;
}

.banner-title {
  margin: 0 0 8px;
  color: var(--neon);
  font-size: 17px;
  font-weight: 900;
  line-height: 1.35;
  text-shadow: 0 0 14px rgba(45, 212, 191, 0.22);
}

.banner-mini-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11.5px;

  .row-icon {
    color: var(--neon);
  }

  .row-label {
    color: rgba(226, 232, 240, 0.65);
    font-weight: 600;
  }

  .row-value {
    color: #f8fafc;
    font-weight: 800;
  }
}

.mini-row--ok {
  background: rgba(45, 212, 191, 0.08);
  border-color: rgba(45, 212, 191, 0.26);
}

.mini-row--alert {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.35);

  .row-value {
    color: #fde68a;
  }
}

.text-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.live-pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--neon);
  box-shadow: 0 0 8px var(--neon);
  animation: pulseDot 1.6s ease-in-out infinite;
}

.cyber-action-btn {
  border-radius: 11px;
  font-size: 12px;
  font-weight: 700;
  padding: 7px 13px;
  transition: all 0.25s ease;
}

.btn-refresh {
  background: rgba(129, 140, 248, 0.14);
  border: 1px solid rgba(129, 140, 248, 0.42);
  color: #e0e7ff;

  &:hover {
    background: rgba(129, 140, 248, 0.25);
    border-color: #818cf8;
    color: #ffffff;
    box-shadow: 0 0 16px rgba(129, 140, 248, 0.3);
    transform: translateY(-1px);
  }
}

.btn-rescan {
  background: rgba(45, 212, 191, 0.14);
  border: 1px solid rgba(45, 212, 191, 0.42);
  color: #99f6e4;

  &:hover {
    background: rgba(45, 212, 191, 0.24);
    border-color: #2dd4bf;
    color: #ffffff;
    box-shadow: 0 0 16px rgba(45, 212, 191, 0.3);
    transform: translateY(-1px);
  }
}

.btn-optimize {
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.42);
  color: #fde68a;

  &:hover {
    background: rgba(245, 158, 11, 0.24);
    border-color: #f59e0b;
    color: #ffffff;
    box-shadow: 0 0 16px rgba(245, 158, 11, 0.3);
    transform: translateY(-1px);
  }
}

.btn-clear-temp {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.42);
  color: #fca5a5;

  &:hover {
    background: rgba(239, 68, 68, 0.24);
    border-color: #ef4444;
    color: #ffffff;
    box-shadow: 0 0 16px rgba(239, 68, 68, 0.3);
    transform: translateY(-1px);
  }
}

.header-alert-strip {
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.32);
}

.alert-strip-icon {
  color: #fbbf24;
  flex-shrink: 0;
}

.alert-strip-title {
  font-size: 12.5px;
  font-weight: 800;
  color: #fde68a;
}

.issue-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(251, 191, 36, 0.24);
  font-size: 11px;
  color: #f1f5f9;
}

.health-panel {
  position: relative;
}

.section-eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  color: $violet;
  font-size: 13px;
  font-weight: 800;

  .heartbeat-icon {
    animation: heartbeat 2s ease-in-out infinite;
  }
}

.section-title {
  margin-top: 4px;
  color: $ink;
  font-size: 22px;
  font-weight: 900;
}

.command-card {
  position: relative;
  min-height: 270px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  border-radius: 24px;
  color: #e2e8f0;
  background: linear-gradient(145deg, #181534 0%, #1f1943 55%, #131c36 100%);
  border: 1px solid rgba(148, 163, 184, 0.16);
  box-shadow: 0 20px 45px -18px rgba(15, 10, 45, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.05) inset;
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:hover {
    transform: translateY(-6px);
    box-shadow: 0 28px 55px -15px rgba(15, 10, 45, 0.8), 0 0 30px rgba(139, 92, 246, 0.25);
  }

  &::before {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    height: 4px;
    z-index: 3;
    box-shadow: 0 0 14px var(--neon);
  }
}

.card-opcache { --neon: #a78bfa; &::before { background: linear-gradient(90deg, #a78bfa, #6d28d9); } }
.card-db { --neon: #2dd4bf; &::before { background: linear-gradient(90deg, #2dd4bf, #0f766e); } }
.card-disk { --neon: #38bdf8; &::before { background: linear-gradient(90deg, #38bdf8, #0284c7); } }
.card-default { --neon: #818cf8; &::before { background: linear-gradient(90deg, #818cf8, #4f46e5); } }

.card-alert-failed {
  --neon: #ef4444;
  border: 1.5px solid rgba(239, 68, 68, 0.45);
  background: linear-gradient(145deg, #2a1222 0%, #20132b 50%, #151026 100%);
  box-shadow: 0 20px 45px -15px rgba(239, 68, 68, 0.25), inset 0 0 25px rgba(239, 68, 68, 0.08);

  &::before {
    background: linear-gradient(90deg, #f87171, #ef4444);
    animation: flashAlert 2.5s infinite alternate;
  }

  &:hover {
    box-shadow: 0 28px 60px -15px rgba(239, 68, 68, 0.4), 0 0 32px rgba(239, 68, 68, 0.3);
  }
}

.card-alert-warning {
  --neon: #f59e0b;
  border: 1.5px solid rgba(245, 158, 11, 0.4);
  background: linear-gradient(145deg, #2b1d16 0%, #221a2c 50%, #161426 100%);

  &::before {
    background: linear-gradient(90deg, #fbbf24, #d97706);
  }
}

.pulse-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: $danger-color;
  box-shadow: 0 0 8px $danger-color;
  animation: pulseDot 1.4s infinite;
}

.command-card-noise {
  position: absolute;
  inset: 0;
  opacity: 0.08;
  pointer-events: none;
  background-image: radial-gradient(rgba(255, 255, 255, 0.9) 0.7px, transparent 0.7px);
  background-size: 15px 15px;
}

.command-scanline {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(180deg, transparent 0%, rgba(255, 255, 255, 0.035) 48%, transparent 52%);
  background-size: 100% 220%;
  animation: radarScan 5.5s linear infinite;
}

.command-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 0;
}

.command-tag {
  color: rgba(226, 232, 240, 0.65);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.2px;
}

.command-body {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 20px 10px;
}

.command-gauge {
  flex-shrink: 0;
  filter: drop-shadow(0 0 10px rgba(0, 0, 0, 0.3));
}

.gauge-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;

  .gauge-percentage-value {
    color: #f8fafc;
    font-size: 15px;
    font-weight: 900;
    line-height: 1;
  }

  .gauge-status-label {
    color: rgba(226, 232, 240, 0.6);
    font-size: 8px;
    font-weight: 700;
    margin-top: 2px;
  }
}

.command-icon-display {
  position: relative;
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at center, rgba(255, 255, 255, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%);
  border: 2px dashed rgba(255, 255, 255, 0.16);
  box-shadow: 0 0 20px rgba(0, 0, 0, 0.35), inset 0 0 15px rgba(255, 255, 255, 0.03);
  transition: all 0.3s ease;

  .icon-ring-pulse {
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.08);
    pointer-events: none;
  }

  .icon-status-sub {
    font-size: 8px;
    font-weight: 800;
    margin-top: 3px;
    opacity: 0.9;
  }

  &.icon-display-ok {
    border-color: rgba(45, 212, 191, 0.35);
    background: radial-gradient(circle at center, rgba(45, 212, 191, 0.12) 0%, rgba(15, 23, 42, 0.7) 100%);
    box-shadow: 0 0 16px rgba(45, 212, 191, 0.18);
  }

  &.icon-display-warning {
    border-color: rgba(245, 158, 11, 0.45);
    background: radial-gradient(circle at center, rgba(245, 158, 11, 0.15) 0%, rgba(15, 23, 42, 0.7) 100%);
    box-shadow: 0 0 16px rgba(245, 158, 11, 0.2);
  }

  &.icon-display-failed,
  &.icon-display-crashed {
    border-color: rgba(239, 68, 68, 0.55);
    background: radial-gradient(circle at center, rgba(239, 68, 68, 0.18) 0%, rgba(15, 23, 42, 0.7) 100%);
    box-shadow: 0 0 20px rgba(239, 68, 68, 0.25);
  }
}

.command-legend {
  flex: 1;
  min-width: 0;
}

.legend-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: var(--neon);
  font-size: 13.5px;
  font-weight: 800;
}

.legend-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mini-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 11px;

  .row-label {
    color: rgba(226, 232, 240, 0.65);
    font-weight: 600;
  }

  .row-value {
    overflow: hidden;
    color: #f8fafc;
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.summary-container {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  font-size: 11.5px;

  .summary-title {
    color: rgba(226, 232, 240, 0.5);
    font-size: 10px;
  }

  .summary-text {
    color: #f1f5f9;
    font-weight: 700;
  }
}

.issue-notification-box {
  position: relative;
  z-index: 2;
  margin: 4px 16px 14px;
  padding: 8px 12px;
  border-radius: 12px;
  backdrop-filter: blur(8px);
  font-size: 11px;

  &.box-failed, &.box-crashed {
    background: rgba(239, 68, 68, 0.16);
    border: 1px solid rgba(248, 113, 113, 0.35);
    color: #fca5a5;
  }

  &.box-warning {
    background: rgba(245, 158, 11, 0.14);
    border: 1px solid rgba(251, 191, 36, 0.35);
    color: #fcd34d;
  }

  .notification-header {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 800;
    font-size: 10px;
    opacity: 0.9;
    margin-bottom: 2px;
  }

  .notification-body {
    line-height: 1.5;
    word-break: break-word;
    font-family: monospace, sans-serif;
  }
}

.command-footer-dots {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  padding: 0 20px 12px;

  span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--neon);
    opacity: 0.6;
  }
}

.fancy-badge {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.badge-on {
  color: #5eead4;
  background: rgba(45, 212, 191, 0.14);
  border: 1px solid rgba(45, 212, 191, 0.35);
}

.badge-warn {
  color: #fcd34d;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.badge-off {
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid rgba(239, 68, 68, 0.45);
}

.health-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.05);
}

.badge-healthy {
  color: #166534;
  background: rgba(220, 252, 231, 0.85);
}

.badge-degraded {
  color: #991b1b;
  background: rgba(254, 226, 226, 0.9);
}

.status-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 4px rgba(34, 197, 94, 0.2), 0 0 12px #22c55e;
}

.dot-red {
  background: #ef4444 !important;
  box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.25), 0 0 12px #ef4444 !important;
  animation: pulseDot 1.5s infinite;
}

.health-alert-box {
  border-radius: 18px;
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 25px rgba(239, 68, 68, 0.08);

  &.alert-error {
    background: linear-gradient(135deg, rgba(254, 242, 242, 0.95), rgba(255, 228, 230, 0.9));
    border: 1.5px solid rgba(244, 63, 94, 0.4);
  }
}

.alert-icon-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  color: #dc2626;
  background: #fee2e2;
}

.health-loading-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: rgba(226, 232, 240, 0.7);

  .loading-text {
    font-size: 12px;
    font-weight: 700;
  }
}

.health-checked-at {
  margin-top: -6px;
  margin-bottom: 24px;
  padding: 0 4px;
  color: #858198;
  font-size: 11.5px;
  font-weight: 600;

  .total-count-badge {
    padding: 3px 8px;
    border-radius: 6px;
    background: rgba(118, 87, 245, 0.08);
    color: $violet;
  }
}

.ltr-num {
  direction: ltr;
  unicode-bidi: embed;
}

.ltr-text {
  direction: ltr;
  text-align: left;
}

@keyframes radarScan {
  from { background-position: 0 -110%; }
  to { background-position: 0 110%; }
}

@keyframes heartbeat {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.15); }
}

@keyframes pulseDot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(0.85); }
}

@keyframes orbitSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes ringPulse {
  0% {
    transform: scale(0.95);
    opacity: 0.45;
  }
  70% {
    transform: scale(1.12);
    opacity: 0;
  }
  100% {
    transform: scale(1.12);
    opacity: 0;
  }
}

@keyframes flashAlert {
  0% { box-shadow: 0 0 8px rgba(239, 68, 68, 0.4); }
  100% { box-shadow: 0 0 20px rgba(239, 68, 68, 0.8); }
}

@media (max-width: 1439px) {
  .banner-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 600px) {
  .section-title { font-size: 18px; }
  .banner-actions {
    width: 100%;

    .cyber-action-btn {
      flex: 1 1 auto;
    }
  }
}
</style>
