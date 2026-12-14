import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { toast } from "sonner";

import memeflix from "../../../public/assetss/images/memeflix.icon.jpg";

import {
  sendPasswordRecovery,
  updatePasswordReset,
} from "@/lib/appwrite/api";

import "./BullAuth.css";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  /* =========================================================
     RECOVERY PARAMETERS

     Appwrite sends the user back with:

     ?userId=...
     &secret=...
  ========================================================= */

  const userId = searchParams.get("userId");
  const secret = searchParams.get("secret");

  const isResetMode = Boolean(userId && secret);

  /* =========================================================
     FORM STATE
  ========================================================= */

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  /* =========================================================
     VISUAL STATE
  ========================================================= */

  const [focusedField, setFocusedField] = useState<
    "email" | "password" | "confirmPassword" | null
  >(null);

  const [showPassword, setShowPassword] = useState(false);

  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [blinking, setBlinking] = useState(false);

  const [pupilOffset, setPupilOffset] = useState({
    x: 0,
    y: 0,
  });

  /* =========================================================
     THEME
  ========================================================= */

  const currentTheme = useMemo(() => {
    if (isSuccess) {
      return "theme-success";
    }

    if (hasError) {
      return "theme-red";
    }

    if (
      focusedField !== null ||
      email.length > 0 ||
      password.length > 0 ||
      confirmPassword.length > 0
    ) {
      return "theme-orange";
    }

    return "theme-green";
  }, [
    hasError,
    focusedField,
    email,
    password,
    confirmPassword,
    isSuccess,
  ]);

  /* =========================================================
     NATURAL BLINKING
  ========================================================= */

  useEffect(() => {
    if (
      focusedField === "password" ||
      focusedField === "confirmPassword"
    ) {
      return;
    }

    const interval = setInterval(() => {
      if (Math.random() > 0.35) {
        setBlinking(true);

        setTimeout(() => {
          setBlinking(false);
        }, 180);
      }
    }, 3200);

    return () => {
      clearInterval(interval);
    };
  }, [focusedField]);

  /* =========================================================
     ERROR
  ========================================================= */

  const clearError = () => {
    if (hasError) {
      setHasError(false);
      setErrorMessage("");
    }
  };

  /* =========================================================
     PUPIL
  ========================================================= */

  const updatePupil = (value: string) => {
    const textLen = value.length;

    const calculatedX = Math.min(
      Math.max(-5 + textLen * 0.5, -6),
      7
    );

    setPupilOffset({
      x: calculatedX,
      y: 3,
    });
  };

  /* =========================================================
     INPUT HANDLERS
  ========================================================= */

  const handleEmailChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;

    setEmail(value);
    clearError();
    updatePupil(value);
  };

  const handlePasswordChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;

    setPassword(value);
    clearError();
  };

  const handleConfirmPasswordChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;

    setConfirmPassword(value);
    clearError();
  };

  /* =========================================================
     FOCUS
  ========================================================= */

  const handleFocus = (
    field:
      | "email"
      | "password"
      | "confirmPassword"
  ) => {
    setFocusedField(field);
    clearError();

    if (field === "email") {
      updatePupil(email);
    }

    if (field === "password") {
      updatePupil(password);
    }

    if (field === "confirmPassword") {
      updatePupil(confirmPassword);
    }
  };

  const handleBlur = () => {
    setFocusedField(null);

    setPupilOffset({
      x: 0,
      y: 0,
    });
  };

  /* =========================================================
     EYEBROWS
  ========================================================= */

  const getEyebrowClasses = () => {
    if (isSuccess) {
      return {
        left: "brow-happy-left",
        right: "brow-happy-right",
      };
    }

    if (hasError) {
      return {
        left: "brow-angry-left",
        right: "brow-angry-right",
      };
    }

    if (focusedField) {
      return {
        left: "brow-focus-left",
        right: "brow-focus-right",
      };
    }

    return {
      left: "brow-idle-left",
      right: "brow-idle-right",
    };
  };

  const brows = getEyebrowClasses();

  /* =========================================================
     EYE COVERING
  ========================================================= */

  const isEyesCovered =
    focusedField === "password" ||
    focusedField === "confirmPassword";

  const isPeeking =
    isEyesCovered && showPassword;

  /* =========================================================
     SUBMIT
  ========================================================= */

  const handleForgotPasswordSubmit = async (
    e?: FormEvent<HTMLFormElement>
  ) => {
    e?.preventDefault();

    clearError();

    /* =======================================================
       SEND RESET LINK
    ======================================================= */

    if (!isResetMode) {
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanEmail) {
        setHasError(true);
        setErrorMessage(
          "Please enter your email address."
        );
        return;
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          cleanEmail
        )
      ) {
        setHasError(true);
        setErrorMessage(
          "Please enter a valid email address."
        );
        return;
      }

      setIsSubmitting(true);

      try {
        console.log(
          "SENDING PASSWORD RESET LINK..."
        );

        await sendPasswordRecovery(cleanEmail);

        console.log(
          "PASSWORD RESET LINK SENT"
        );

        setEmail(cleanEmail);

        setIsSuccess(true);

        toast.success(
          "Password reset link sent to your email."
        );
      } catch (error: any) {
        console.error(
          "SEND PASSWORD RESET ERROR:",
          error
        );

        const message =
          error?.message ||
          "Unable to send password reset link.";

        setHasError(true);
        setErrorMessage(message);

        toast.error(message);
      } finally {
        setIsSubmitting(false);
      }

      return;
    }

    /* =======================================================
       CHANGE PASSWORD
    ======================================================= */

    if (password.length < 8) {
      setHasError(true);
      setErrorMessage(
        "Password must be at least 8 characters."
      );
      return;
    }

    if (password !== confirmPassword) {
      setHasError(true);
      setErrorMessage(
        "Passwords do not match."
      );
      return;
    }

    if (!userId || !secret) {
      setHasError(true);
      setErrorMessage(
        "This password reset link is invalid or expired."
      );
      return;
    }

    setIsSubmitting(true);

    try {
      console.log(
        "UPDATING PASSWORD..."
      );

      await updatePasswordReset({
        userId,
        secret,
        password,
      });

      console.log(
        "PASSWORD UPDATED SUCCESSFULLY"
      );

      setIsSuccess(true);

      toast.success(
        "Password changed successfully!"
      );

      setTimeout(() => {
        navigate("/sign-in", {
          replace: true,
        });
      }, 1200);
    } catch (error: any) {
      console.error(
        "UPDATE PASSWORD ERROR:",
        error
      );

      const message =
        error?.message ||
        "Unable to change your password.";

      setHasError(true);
      setErrorMessage(message);

      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /* =========================================================
     RESET FORM
  ========================================================= */

  const handleReset = () => {
    setEmail("");
    setPassword("");
    setConfirmPassword("");

    setHasError(false);
    setErrorMessage("");

    setIsSuccess(false);
    setIsSubmitting(false);

    setFocusedField(null);

    setShowPassword(false);

    setPupilOffset({
      x: 0,
      y: 0,
    });
  };

  /* =========================================================
     RETURN
  ========================================================= */

  return (
    <div
      className={`min-h-screen flex flex-col justify-between transition-colors duration-500 ${currentTheme}`}
    >
      {/* =====================================================
          HEADER
      ===================================================== */}

      <header className="pt-8 sm:pt-12 px-4 text-center text-white z-10 select-none">
        <img
          src={memeflix}
          alt="MEMEFLIX"
          className="memelogo"
        />
      </header>

      {/* =====================================================
          MAIN
      ===================================================== */}

      <main className="auth-main">

        {/* =================================================
            BULL
        ================================================= */}

        <div
          className={`bull-container ${
            hasError
              ? "animate-shake"
              : isSuccess
              ? "animate-bounce-happy"
              : "animate-float"
          }`}
        >
          <svg
            viewBox="0 0 600 460"
            className="bull-svg w-full h-full block"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* =================================================
                GRADIENT
            ================================================= */}

            <defs>
              <linearGradient
                id="hornGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop
                  offset="0%"
                  stopColor="var(--bull-tuft)"
                />

                <stop
                  offset="100%"
                  stopColor="var(--bull-dark)"
                />
              </linearGradient>
            </defs>

            {/* =================================================
                LEFT HORN
            ================================================= */}

            <path
              d="M 175 195 C 145 130 190 70 235 125 C 215 150 195 170 175 195 Z"
              fill="url(#hornGrad)"
              stroke="var(--bull-dark)"
              strokeWidth="3"
            />

            {/* =================================================
                RIGHT HORN
            ================================================= */}

            <path
              d="M 425 195 C 455 130 410 70 365 125 C 385 150 405 170 425 195 Z"
              fill="url(#hornGrad)"
              stroke="var(--bull-dark)"
              strokeWidth="3"
            />

            {/* =================================================
                BODY
            ================================================= */}

            <path
              d="M 20 460 C 20 230 130 175 300 175 C 470 175 580 230 580 460 Z"
              className="bull-body-fill"
            />

            {/* =================================================
                HAIR
            ================================================= */}

            <path
              d="M 270 175 C 290 145 310 145 330 175 C 315 170 285 170 270 175 Z"
              className="bull-tuft-fill"
            />

            {/* =================================================
                LEFT EAR
            ================================================= */}

            <ellipse
              cx="160"
              cy="205"
              rx="26"
              ry="14"
              transform="rotate(-20 160 205)"
              className="bull-tuft-fill"
            />

            {/* =================================================
                RIGHT EAR
            ================================================= */}

            <ellipse
              cx="440"
              cy="205"
              rx="26"
              ry="14"
              transform="rotate(20 440 205)"
              className="bull-tuft-fill"
            />

            {/* =================================================
                LEFT EYE
            ================================================= */}

            <g transform="translate(252, 222)">
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="#ffffff"
                stroke="var(--bull-dark)"
                strokeWidth="4"
              />

              {!isEyesCovered && (
                <circle
                  cx={pupilOffset.x}
                  cy={pupilOffset.y}
                  r="9"
                  className="bull-pupil-fill pupil"
                />
              )}

              <path
                d="M -22 0 A 22 22 0 0 1 22 0 L 22 -22 L -22 -22 Z"
                className={`eyelid ${
                  isEyesCovered || blinking
                    ? "eyelid-closed"
                    : "eyelid-open"
                }`}
              />

              {(isEyesCovered || blinking) && (
                <line
                  x1="-19"
                  y1="0"
                  x2="19"
                  y2="0"
                  stroke="var(--bull-dark)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              )}

              <line
                x1="-24"
                y1="-27"
                x2="20"
                y2="-27"
                className={`bull-dark-stroke ${brows.left}`}
                strokeWidth="7"
                strokeLinecap="round"
              />
            </g>

            {/* =================================================
                RIGHT EYE
            ================================================= */}

            <g transform="translate(348, 222)">
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="#ffffff"
                stroke="var(--bull-dark)"
                strokeWidth="4"
              />

              {(!isEyesCovered || isPeeking) && (
                <circle
                  cx={pupilOffset.x}
                  cy={pupilOffset.y}
                  r="9"
                  className="bull-pupil-fill pupil"
                />
              )}

              <path
                d="M -22 0 A 22 22 0 0 1 22 0 L 22 -22 L -22 -22 Z"
                className={`eyelid ${
                  (isEyesCovered && !isPeeking) ||
                  blinking
                    ? "eyelid-closed"
                    : "eyelid-open"
                }`}
              />

              {((isEyesCovered && !isPeeking) ||
                blinking) && (
                <line
                  x1="-19"
                  y1="0"
                  x2="19"
                  y2="0"
                  stroke="var(--bull-dark)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              )}

              <line
                x1="-20"
                y1="-27"
                x2="24"
                y2="-27"
                className={`bull-dark-stroke ${brows.right}`}
                strokeWidth="7"
                strokeLinecap="round"
              />
            </g>

            {/* =================================================
                NOSE
            ================================================= */}

            <g className="bull-nose">
              <ellipse
                cx="300"
                cy="275"
                rx="6"
                ry="4"
                className="bull-dark-fill"
                opacity="0.6"
              />

              <ellipse
                cx="282"
                cy="276"
                rx="3.5"
                ry="3"
                className="bull-dark-fill"
              />

              <ellipse
                cx="318"
                cy="276"
                rx="3.5"
                ry="3"
                className="bull-dark-fill"
              />
            </g>

            {/* =================================================
                ARMS
            ================================================= */}

            <path
              d="M 120 325 Q 20 330 150 430"
              className="bull-arm bull-arm-right"
            />

            <path
              d="M 480 325 Q 580 330 450 430"
              className="bull-arm bull-arm-left"
            />
          </svg>

          {/* =================================================
              INPUT PANEL
          ================================================= */}

          <div className="auth-panel">
            <form
              id="forgot-password-form"
              onSubmit={handleForgotPasswordSubmit}
              className="auth-form"
            >
              {/* =================================================
                  EMAIL MODE
              ================================================= */}

              {!isResetMode && (
                <div className="auth-field">
                  <input
                    type="email"
                    required
                    placeholder="Email"
                    value={email}
                    onChange={handleEmailChange}
                    onFocus={() =>
                      handleFocus("email")
                    }
                    onBlur={handleBlur}
                    className="auth-input"
                    disabled={
                      isSubmitting || isSuccess
                    }
                    autoComplete="email"
                  />
                </div>
              )}

              {/* =================================================
                  PASSWORD RESET MODE
              ================================================= */}

              {isResetMode && (
                <>
                  <div className="auth-field relative">
                    <input
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      required
                      minLength={8}
                      placeholder="New Password"
                      value={password}
                      onChange={
                        handlePasswordChange
                      }
                      onFocus={() =>
                        handleFocus("password")
                      }
                      onBlur={handleBlur}
                      className="auth-input"
                      disabled={
                        isSubmitting || isSuccess
                      }
                      autoComplete="new-password"
                    />
                  </div>

                  <div className="auth-field relative">
                    <input
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      required
                      minLength={8}
                      placeholder="Confirm Password"
                      value={confirmPassword}
                      onChange={
                        handleConfirmPasswordChange
                      }
                      onFocus={() =>
                        handleFocus(
                          "confirmPassword"
                        )
                      }
                      onBlur={handleBlur}
                      className="auth-input"
                      disabled={
                        isSubmitting || isSuccess
                      }
                      autoComplete="new-password"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (prev) => !prev
                      )
                    }
                    disabled={
                      isSubmitting || isSuccess
                    }
                    className="text-xs text-white/70 hover:text-white transition mt-1"
                  >
                    {showPassword
                      ? "Hide password"
                      : "Show password"}
                  </button>
                </>
              )}
            </form>
          </div>

          {/* =================================================
              ERROR
          ================================================= */}

          {hasError && (
            <div className="auth-error">
              ⚠️ {errorMessage}
            </div>
          )}

          {/* =================================================
              ACTION BUTTON
          ================================================= */}

          <div className="auth-button-position">

            {/* LEFT PAW */}

            <div
              className="w-7 sm:w-8 h-9 rounded-l-xl -mr-1 flex flex-col justify-around py-1 px-0.5 z-10"
              style={{
                backgroundColor:
                  "var(--bull-dark)",
              }}
            >
              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    "var(--bull-tuft)",
                }}
              />

              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    "var(--bull-tuft)",
                }}
              />

              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    "var(--bull-tuft)",
                }}
              />
            </div>

            {/* CENTER BUTTON */}

            <button
              type="submit"
              form="forgot-password-form"
              disabled={
                isSubmitting || isSuccess
              }
              className="btn-action flex-1 py-1.5 sm:py-2 text-white font-bold text-xs sm:text-sm tracking-widest rounded uppercase select-none cursor-pointer flex items-center justify-center gap-1 disabled:opacity-60"
            >
              {isSubmitting ? (
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />

                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse delay-100" />

                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse delay-200" />
                </span>
              ) : isSuccess ? (
                "✓ Done"
              ) : isResetMode ? (
                "Change Password"
              ) : (
                "Send Reset Link"
              )}
            </button>

            {/* RIGHT PAW */}

            <div
              className="w-7 sm:w-8 h-9 rounded-r-xl -ml-1 flex flex-col items-end justify-around py-1 px-0.5 z-10"
              style={{
                backgroundColor:
                  "var(--bull-dark)",
              }}
            >
              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    "var(--bull-tuft)",
                }}
              />

              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    "var(--bull-tuft)",
                }}
              />

              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    "var(--bull-tuft)",
                }}
              />
            </div>
          </div>
        </div>

      </main>

      {/* =====================================================
          FOOTER
      ===================================================== */}
      <p className="text-lg sm:text-2xl font-light tracking-wide mt-1 sm:mt-2 text-white/90 text-center">
        {isSuccess
          ? isResetMode
            ? "your password has been changed!"
            : "check your email"
          : isResetMode
          ? "secure your account"
          : "reset your password"}
      </p>
      <footer className="py-4 sm:py-6 px-4 text-center z-10">
        <div className="flex items-center justify-center gap-4 text-xs sm:text-sm text-white/90 font-medium">

          <Link
            to="/sign-in"
            className="lower-tabs"
          >
            Already have an account? Sign In
          </Link>

          <span className="opacity-40">
            |
          </span>

          <Link
            to="/sign-up"
            className="lower-tabs"
          >
            Create Account
          </Link>

        </div>
      </footer>

      {/* =====================================================
          SUCCESS MODAL
      ===================================================== */}

      {isSuccess && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div
            className="bg-white rounded-2xl p-6 sm:p-8 max-w-sm w-full text-center shadow-2xl border-4"
            style={{
              borderColor:
                "var(--bull-dark)",
            }}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl font-bold">
              ✓
            </div>

            <h3 className="text-2xl font-bold text-gray-800">
              {isResetMode
                ? "Password Changed"
                : "Check Your Email"}
            </h3>

            <p className="text-sm text-gray-500 mt-2 mb-6">
              {isResetMode
                ? "Your password has been changed successfully."
                : `A password reset link has been sent to ${email}.`}
            </p>

            {!isResetMode && (
              <button
                type="button"
                onClick={handleReset}
                className="text-sm font-semibold underline"
              >
                Use another email
              </button>
            )}

            {isResetMode && (
              <button
                type="button"
                onClick={() =>
                  navigate("/sign-in", {
                    replace: true,
                  })
                }
                className="text-sm font-semibold underline"
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ForgotPassword;