import { lazy } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router'
import { GuestOnly, RequireAuth } from './auth/guards.tsx'
import Layout from './routes/Layout.tsx'
import ErrorPage from './routes/ErrorPage.tsx'

// Each page downloads when first opened (Layout keeps the header meanwhile)
const WishList = lazy(() => import('./routes/WishList.tsx'))
const Preview = lazy(() => import('./routes/Preview.tsx'))
const Login = lazy(() => import('./routes/Login.tsx'))
const Register = lazy(() => import('./routes/Register.tsx'))
const ForgotPassword = lazy(() => import('./routes/ForgotPassword.tsx'))
const ResetPassword = lazy(() => import('./routes/ResetPassword.tsx'))
const VerifyEmail = lazy(() => import('./routes/VerifyEmail.tsx'))
const SharedWishList = lazy(() => import('./routes/SharedWishList.tsx'))
const ConfirmReservation = lazy(() => import('./routes/ReservationLink.tsx').then(m => ({ default: m.ConfirmReservation })))
const CancelReservation = lazy(() => import('./routes/ReservationLink.tsx').then(m => ({ default: m.CancelReservation })))

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path='/' element={<Layout />}>
          <Route element={<GuestOnly />}>
            <Route index element={<Preview />} />
            <Route path='login' element={<Login />} />
            <Route path='register' element={<Register />} />
            <Route path='forgot' element={<ForgotPassword />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path='wishlist' element={<WishList />} />
          </Route>

          <Route path='share/:slug' element={<SharedWishList />} />
          <Route path='reservations/confirm' element={<ConfirmReservation />} />
          <Route path='reservations/cancel' element={<CancelReservation />} />

          <Route path='reset-password' element={<ResetPassword />} />
          <Route path='verify-email' element={<VerifyEmail />} />
          <Route path='*' element={<ErrorPage code={404} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
