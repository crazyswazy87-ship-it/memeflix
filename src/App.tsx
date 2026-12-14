
import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';

import './App.css';
import './_root/index.css';

import { AuthLayout } from './_auth/AuthLayout';
import { RootLayout } from './_root/RootLayout';
import AdminRoute from './_Binn/AdminRoute';

import { Toaster } from '@/components/ui/sonner';
import Loader from '@/components/shared/Loader';

// Keep Home in the main bundle.
import Home from './_root/pages/Home';
import NotFound from './_root/pages/PageNotFound';

// ---- Auth
const SigninForm = lazy(() => import('./_auth/forms/SigninForm'));
const SignupForm = lazy(() => import('./_auth/forms/SignupForm'));
const AuthLoading = lazy(() => import('./_auth/forms/AuthLoading'));
const ForgotPassword = lazy(() => import('./_auth/forms/ForgotPassword'));
const AuthCallback = lazy(() => import('./_auth/forms/AuthCallback'));
const AuthOAuthCallback = lazy(
  () => import('./_auth/forms/AuthOAuthCallbak')
);

// ---- Main app
const Explore = lazy(() => import('./_root/pages/Explore'));
const Saved = lazy(() => import('./_root/pages/Saved'));
const AllUsers = lazy(() => import('./_root/pages/AllUsers'));
const CreatePost = lazy(() => import('./_root/pages/CreatePost'));
const PublisherForm = lazy(
  () => import('./components/forms/PublisherForm')
);
const EditPost = lazy(() => import('./_root/pages/EditPost'));
const Profile = lazy(() => import('./_root/pages/Profile'));
const UpdateProfile = lazy(
  () => import('./_root/pages/UpdateProfile')
);
const LikedPosts = lazy(() => import('./_root/pages/LikedPosts'));
const Repost = lazy(() => import('./components/shared/Repost'));
const Company = lazy(() => import('./_root/pages/Company'));
const Analytics = lazy(() => import('./_root/pages/Analytics'));
const SupportPage = lazy(() => import('./_root/pages/SupportPage'));
const ContactSupport = lazy(
  () => import('./_root/pages/ContactSupport')
);
const Verify = lazy(() => import('./_root/pages/Verify'));
const Notifications = lazy(
  () => import('./_root/pages/Notifications')
);
const Notes = lazy(() => import('./_root/pages/Notes'));
const OccupationAll = lazy(
  () => import('./_root/pages/OccupationAll')
);

// ---- Account status / moderation
const Suspended = lazy(
  () => import('./_root/pages/AccountSuspended')
);
const Appeal = lazy(() => import('./_root/pages/AccountAppeal'));
const AccountAppealApproved = lazy(
  () => import('./_root/pages/AccountAppealApproved')
);
const Banned = lazy(() => import('./_root/pages/AccountBan'));
const Mods = lazy(() => import('./_root/pages/AccountsModeration'));
const SusHistory = lazy(
  () => import('./_root/pages/AccountSusHistory')
);
const Sus = lazy(() => import('./_root/pages/AccountSuspension'));
const PageNotFound = lazy(
  () => import('./_root/pages/PageNotFound')
);
const SesionEnd = lazy(
  () => import('./_root/pages/AccountSession')
);

// ---- Admin
const Denzel = lazy(() => import('./_Binn/Bin/AdminPanel'));

function App() {
  return (
    <main className="main-dev">
      <Suspense fallback={<Loader />}>
        <Routes>
          {/* Public routes */}
          <Route element={<AuthLayout />}>
            <Route path="/" element={<SignupForm />} />
            <Route path="/sign-in" element={<SigninForm />} />
            <Route path="/sign-up" element={<SignupForm />} />

            <Route path="/auth-loading" element={<AuthLoading />} />
            <Route
              path="/forgot-password"
              element={<ForgotPassword />}
            />
            <Route
              path="/auth/callback"
              element={<AuthCallback />}
            />
            <Route
              path="/auth/oauth-callback"
              element={<AuthOAuthCallback />}
            />
          </Route>

          {/* Private routes */}
          <Route element={<RootLayout />}>
            <Route path="/home" element={<Home />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="/all-users" element={<AllUsers />} />
            <Route path="/create-post" element={<CreatePost />} />
            <Route path="/publisher" element={<PublisherForm />} />

            

            {/* Dynamic ID routes */}
            <Route path="/update-post/:id" element={<EditPost />} />
            <Route path="/profile/:id/*" element={<Profile />} />
            <Route
              path="/update-profile/:id"
              element={<UpdateProfile />}
            />
            <Route path="/repost/:id" element={<Repost />} />
            <Route path="/verify/:id" element={<Verify />} />

            <Route path="/liked-posts" element={<LikedPosts />} />
            <Route path="/blockseven" element={<Company />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/support" element={<SupportPage />} />
            <Route
              path="/contact-support/:category"
              element={<ContactSupport />}
            />
            <Route
              path="/notifications"
              element={<Notifications />}
            />
            <Route path="/add-note" element={<Notes />} />
            <Route path="/occupation" element={<OccupationAll />} />

            {/* Account status / moderation */}
            <Route path="/suspended" element={<Suspended />} />
            <Route path="/appeal" element={<Appeal />} />
            <Route
              path="/appeal-approved"
              element={<AccountAppealApproved />}
            />
            <Route path="/permanent-ban" element={<Banned />} />
            <Route path="/moderation" element={<Mods />} />
            <Route
              path="/suspension-history"
              element={<SusHistory />}
            />
            <Route path="/sus" element={<Sus />} />
            <Route path="/page-error" element={<PageNotFound />} />
            <Route path="/session-end" element={<SesionEnd />} />

            {/* Keep the catch-all last */}
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Admin */}
          <Route element={<AdminRoute />}>
            <Route path="/blockbasa" element={<Denzel />} />
          </Route>
        </Routes>
      </Suspense>

      <Toaster />
    </main>
  );
}

export default App;