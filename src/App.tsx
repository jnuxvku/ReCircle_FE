import { useEffect } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { api } from './api'
import { Btn, Screen, Toast } from './components'
import { I18nProvider, useI18n } from './i18n'
import { Empty } from './Mascot'
import { StoreProvider, useStore } from './store'
import { AIResult, AIUnsure, Home, NotForPickup, Onboarding, Snap, WritePost } from './screens/Entry'
import { CollectorPickups, CompletePickup, DropOff, MapScreen, PostDetail, Reserve, RouteScreen } from './screens/Collector'
import { Account, Admin, Guide, Impact, MyShares, Notifications, PickedUp } from './screens/Resident'

function Pickups() {
  const { role } = useStore()
  return role === 'collector' ? <CollectorPickups /> : <MyShares />
}

/** The installed app always opens here: whoever already has an account goes on to their own first screen. */
function Start() {
  const { role } = useStore()
  return api.hasAccount() ? <Navigate to={role === 'collector' ? '/map' : '/home'} replace /> : <Onboarding />
}

/** Shows loading or a retry button until the first load is done. */
function NeedsData() {
  const { data, loadError, waking, reload, start } = useStore()
  const { t } = useI18n()
  useEffect(start, [start])
  if (data) return <Outlet />
  return (
    <Screen title="">
      <div role="status"><Empty state={loadError ? 'hazard' : waking ? 'empty' : 'default'}>{t(loadError ? 'error.load' : waking ? 'common.waking' : 'common.loading')}</Empty></div>
      {loadError && <Btn onClick={reload}>{t('error.retry')}</Btn>}
    </Screen>
  )
}

function ErrorToast() {
  const { error, notice } = useStore()
  const { t } = useI18n()
  return <Toast text={(error && t(error)) || (notice && t(notice))} />
}

export default function App() {
  return (
    <I18nProvider>
      <StoreProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Start />} />
            <Route path="/snap" element={<Snap />} />
            <Route path="/result" element={<AIResult />} />
            <Route path="/unsure" element={<AIUnsure />} />
            <Route path="/not-for-pickup" element={<NotForPickup />} />
            <Route path="/post/new" element={<WritePost />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/guide" element={<Guide />} />
            <Route element={<NeedsData />}>
              <Route path="/home" element={<Home />} />
              <Route path="/map" element={<MapScreen />} />
              <Route path="/post/:id" element={<PostDetail />} />
              <Route path="/reserve/:id" element={<Reserve />} />
              <Route path="/route" element={<RouteScreen />} />
              <Route path="/pickups" element={<Pickups />} />
              <Route path="/pickup/:id/complete" element={<CompletePickup />} />
              <Route path="/picked-up/:id" element={<PickedUp />} />
              <Route path="/dropoff" element={<DropOff />} />
              <Route path="/impact" element={<Impact />} />
              <Route path="/account" element={<Account />} />
              <Route path="/notifications" element={<Notifications />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ErrorToast />
        </HashRouter>
      </StoreProvider>
    </I18nProvider>
  )
}
