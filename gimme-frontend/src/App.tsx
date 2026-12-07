import { BrowserRouter, Routes, Route } from 'react-router'
import { GuestOnly, RequireAuth } from './auth/guards.tsx'
import Layout from './routes/Layout.tsx'
import WishList from './routes/WishList.tsx'
import Preview from './routes/Preview.tsx'
import Login from './routes/Login.tsx'
import Register from './routes/Register.tsx'
import ForgotPassword from './routes/ForgotPassword.tsx'
import ResetPassword from './routes/ResetPassword.tsx'
import VerifyEmail from './routes/VerifyEmail.tsx'
import ErrorPage from './routes/ErrorPage.tsx'
import SharedWishList from './routes/SharedWishList.tsx'
import { CancelReservation, ConfirmReservation } from './routes/ReservationLink.tsx'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path='/' element={<Layout />}>
          {/* Guests only: logged-in users are redirected to /wishlist */}
          <Route element={<GuestOnly />}>
            <Route index element={<Preview />} />
            <Route path='login' element={<Login />} />
            <Route path='register' element={<Register />} />
            <Route path='forgot' element={<ForgotPassword />} />
          </Route>

          {/* Logged-in users only: guests are redirected to / */}
          <Route element={<RequireAuth />}>
            <Route path='wishlist' element={<WishList />} />
          </Route>

          {/* Guest view of a wishlist through its share link, works logged in or not */}
          <Route path='share/:slug' element={<SharedWishList />} />
          {/* Links from the guest reservation emails, logged in or not */}
          <Route path='reservations/confirm' element={<ConfirmReservation />} />
          <Route path='reservations/cancel' element={<CancelReservation />} />

          {/* Opened from the reset email, works logged in or not */}
          <Route path='reset-password' element={<ResetPassword />} />
          {/* From the "confirm your email" email (email notifications), logged in or not */}
          <Route path='verify-email' element={<VerifyEmail />} />
          {/* Any unknown address: themed 404 page (logged in or not) */}
          <Route path='*' element={<ErrorPage code={404} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
