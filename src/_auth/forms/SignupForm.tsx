import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import memeflix from "../../../public/assetss/images/memeflix.icon.jpg";

import {
  useSendEmailOTP,
  useVerifyEmailOTP,
  useCompleteEmailSignup,
  useSignInWithGoogle,
} from "@/lib/react-query/queriesAndMutations";

import { useUserContext } from "@/constants/context/AuthContext";
import "./BullAuth.css";
import OtpVerification from "./OtpVerification";

const OTP_RESEND_DELAY = 24; // seconds
const OTP_MAX_REQUESTS = 5;
const OTP_LOCK_DURATION = 12 * 60 * 60 * 1000; // 12 hours

const OTP_STORAGE_KEY = "memeflix_otp_limit";

type OtpLimitState = {
  count: number;
  lockedUntil: number | null;
};

const getStoredOtpLimit = (): OtpLimitState => {
  try {
    const stored = localStorage.getItem(OTP_STORAGE_KEY);

    if (!stored) {
      return {
        count: 0,
        lockedUntil: null,
      };
    }

    const parsed = JSON.parse(stored);

    if (
      typeof parsed?.count !== "number" ||
      (parsed.lockedUntil !== null &&
        typeof parsed.lockedUntil !== "number")
    ) {
      return {
        count: 0,
        lockedUntil: null,
      };
    }

    // Lock expired
    if (
      parsed.lockedUntil &&
      Date.now() >= parsed.lockedUntil
    ) {
      localStorage.removeItem(OTP_STORAGE_KEY);

      return {
        count: 0,
        lockedUntil: null,
      };
    }

    return parsed;
  } catch {
    return {
      count: 0,
      lockedUntil: null,
    };
  }
};

const saveOtpLimit = (state: OtpLimitState) => {
  localStorage.setItem(
    OTP_STORAGE_KEY,
    JSON.stringify(state),
  );
};

const SignupForm = () => {
  const navigate = useNavigate();
  const { checkAuthUser } = useUserContext();

  /*
   * =========================================================
   * OTP LIMIT STATE
   * =========================================================
   */

  const [otpResendIn, setOtpResendIn] = useState(0);

  const [otpRequestCount, setOtpRequestCount] =
    useState(() => getStoredOtpLimit().count);

  const [otpLockedUntil, setOtpLockedUntil] =
    useState<number | null>(
      () => getStoredOtpLimit().lockedUntil,
    );

  /*
   * =========================================================
   * FORM STATE
   * =========================================================
   */

  const [step, setStep] = useState(1);

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  /*
   * =========================================================
   * EMAIL OTP STATE
   * =========================================================
   */

  const [emailTokenUserId, setEmailTokenUserId] =
    useState("");

  const [emailVerified, setEmailVerified] =
    useState(false);

  /*
   * =========================================================
   * REACT QUERY
   * =========================================================
   */

  const {
    mutateAsync: sendEmailOTP,
    isPending: isSendingOTP,
  } = useSendEmailOTP();

  const {
    mutateAsync: verifyEmailOTP,
    isPending: isVerifyingOTP,
  } = useVerifyEmailOTP();

  const {
    mutateAsync: completeEmailSignup,
    isPending: isCompletingSignup,
  } = useCompleteEmailSignup();

  const {
    mutateAsync: googleSignup,
    isPending: isGoogleSigningIn,
  } = useSignInWithGoogle();

  /*
   * =========================================================
   * VISUAL STATE
   * =========================================================
   */

  const [focusedField, setFocusedField] = useState<
    | "email"
    | "otp"
    | "name"
    | "username"
    | "password"
    | "confirmPassword"
    | null
  >(null);

  const [showPassword, setShowPassword] =
    useState(false);

  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const [isSuccess, setIsSuccess] = useState(false);

  const [pupilOffset, setPupilOffset] = useState({
    x: 0,
    y: 0,
  });

  const [blinking, setBlinking] = useState(false);

  /*
   * =========================================================
   * BUSY
   * =========================================================
   */

  const isBusy =
    isSubmitting ||
    isSendingOTP ||
    isVerifyingOTP ||
    isCompletingSignup ||
    isGoogleSigningIn;

  /*
   * =========================================================
   * OTP LOCK
   * =========================================================
   */

  const isOtpLocked =
    otpLockedUntil !== null &&
    Date.now() < otpLockedUntil;

  /*
   * =========================================================
   * OTP LOCK TIMER
   * =========================================================
   */

  useEffect(() => {
    if (!otpLockedUntil) return;

    const interval = setInterval(() => {
      if (Date.now() >= otpLockedUntil) {
        setOtpLockedUntil(null);
        setOtpRequestCount(0);

        localStorage.removeItem(
          OTP_STORAGE_KEY,
        );
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [otpLockedUntil]);

  /*
   * =========================================================
   * RESEND COUNTDOWN
   * =========================================================
   */

  useEffect(() => {
    if (otpResendIn <= 0) return;

    const interval = setInterval(() => {
      setOtpResendIn((previous) =>
        previous <= 1 ? 0 : previous - 1,
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [otpResendIn]);

  /*
   * =========================================================
   * NATURAL BLINKING
   * =========================================================
   */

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

  /*
   * =========================================================
   * THEME
   * =========================================================
   */

  const currentTheme = useMemo(() => {
    if (isSuccess) {
      return "theme-success";
    }

    if (hasError) {
      return "theme-red";
    }

    if (
      focusedField !== null ||
      name.length > 0 ||
      username.length > 0 ||
      email.length > 0 ||
      password.length > 0 ||
      otp.length > 0
    ) {
      return "theme-orange";
    }

    return "theme-green";
  }, [
    hasError,
    focusedField,
    name,
    username,
    email,
    password,
    otp,
    isSuccess,
  ]);

  /*
   * =========================================================
   * ERROR
   * =========================================================
   */

  const clearError = () => {
    if (hasError) {
      setHasError(false);
      setErrorMessage("");
    }
  };

  /*
   * =========================================================
   * PUPIL
   * =========================================================
   */

  const updatePupil = (value: string) => {
    const textLen = value.length;

    const calculatedX = Math.min(
      Math.max(-5 + textLen * 1.2, -6),
      7,
    );

    const calculatedY =
      value.length > 0 ? 3 : 0;

    setPupilOffset({
      x: calculatedX,
      y: calculatedY,
    });
  };

  /*
   * =========================================================
   * INPUT HANDLERS
   * =========================================================
   */

  const handleEmailChange = (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value;

    setEmail(value);
    clearError();
    updatePupil(value);
  };

  const handleOTPChange = (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value
      .replace(/\D/g, "")
      .slice(0, 6);

    setOtp(value);
    clearError();
    updatePupil(value);
  };

  const handleNameChange = (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value;

    setName(value);
    clearError();
    updatePupil(value);
  };

  const handleUsernameChange = (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value
      .toLowerCase()
      .replace(/\s/g, "");

    setUsername(value);
    clearError();
    updatePupil(value);
  };

  const handlePasswordChange = (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value;

    setPassword(value);
    clearError();
  };

  const handleConfirmPasswordChange = (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value;

    setConfirmPassword(value);
    clearError();
  };

  /*
   * =========================================================
   * FOCUS
   * =========================================================
   */

  const handleFocus = (
    field:
      | "email"
      | "otp"
      | "name"
      | "username"
      | "password"
      | "confirmPassword",
  ) => {
    setFocusedField(field);
    clearError();

    if (field === "email") {
      updatePupil(email);
    }

    if (field === "otp") {
      updatePupil(otp);
    }

    if (field === "name") {
      updatePupil(name);
    }

    if (field === "username") {
      updatePupil(username);
    }
  };

  const handleBlur = () => {
    setFocusedField(null);

    setPupilOffset({
      x: 0,
      y: 0,
    });
  };

  /*
   * =========================================================
   * EYEBROWS
   * =========================================================
   */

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

  const isEyesCovered =
    focusedField === "password" ||
    focusedField === "confirmPassword";

  const isPeeking =
    isEyesCovered && showPassword;

  const shouldCoverEyes =
    focusedField === "password" ||
    focusedField === "confirmPassword";

  const animalWatchingOtp =
    focusedField === "otp" ||
    otp.length > 0;

  /*
   * =========================================================
   * START OTP TIMER
   * =========================================================
   */

  const startOtpTimer = () => {
    setOtpResendIn(OTP_RESEND_DELAY);
  };

  /*
   * =========================================================
   * RECORD OTP REQUEST
   * =========================================================
   */

  const recordOtpRequest = () => {
    const nextCount = otpRequestCount + 1;

    setOtpRequestCount(nextCount);

    /*
     * Fifth request = lock for 12 hours.
     */
    if (nextCount >= OTP_MAX_REQUESTS) {
      const lockedUntil =
        Date.now() + OTP_LOCK_DURATION;

      setOtpLockedUntil(lockedUntil);

      saveOtpLimit({
        count: nextCount,
        lockedUntil,
      });

      return;
    }

    saveOtpLimit({
      count: nextCount,
      lockedUntil: null,
    });
  };

  /*
   * =========================================================
   * OTP LOCK MESSAGE
   * =========================================================
   */

  const getLockMessage = () => {
    if (!otpLockedUntil) {
      return "";
    }

    const remaining = Math.max(
      0,
      otpLockedUntil - Date.now(),
    );

    const hours = Math.floor(
      remaining / (1000 * 60 * 60),
    );

    const minutes = Math.floor(
      (remaining % (1000 * 60 * 60)) /
        (1000 * 60),
    );

    return `Too many code requests. Try again in ${hours}h ${minutes}m.`;
  };

  /*
   * =========================================================
   * MAIN SUBMIT
   * =========================================================
   */

  const handleSignupSubmit = async (
    e?: FormEvent<HTMLFormElement>,
  ) => {
    e?.preventDefault();

    clearError();

    /*
     * ==========================================
     * STEP 1 — EMAIL
     * ==========================================
     */

    if (step === 1) {
      const cleanEmail = email
        .trim()
        .toLowerCase();

      if (!cleanEmail) {
        setHasError(true);
        setErrorMessage(
          "Please enter your email address.",
        );
        return;
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          cleanEmail,
        )
      ) {
        setHasError(true);
        setErrorMessage(
          "Please enter a valid email address.",
        );
        return;
      }

      if (isOtpLocked) {
        setHasError(true);
        setErrorMessage(getLockMessage());
        return;
      }

      setIsSubmitting(true);

      try {
        const token = await sendEmailOTP(
          cleanEmail,
        );

        if (!token?.userId) {
          throw new Error(
            "Appwrite did not return a verification user ID.",
          );
        }

        recordOtpRequest();

        setEmail(cleanEmail);
        setEmailTokenUserId(
          token.userId,
        );
        setOtp("");

        startOtpTimer();

        setStep(2);

        toast.success(
          `Verification code sent to ${cleanEmail}`,
        );
      } catch (error: any) {
        console.error(
          "SEND OTP ERROR:",
          error,
        );

        const message =
          error?.message ||
          "Unable to send verification code.";

        setHasError(true);
        setErrorMessage(message);

        toast.error(message);
      } finally {
        setIsSubmitting(false);
      }

      return;
    }

    /*
     * ==========================================
     * STEP 2 — VERIFY OTP
     * ==========================================
     */

    if (step === 2) {
      const cleanOTP = otp.trim();

      if (!/^\d{6}$/.test(cleanOTP)) {
        setHasError(true);
        setErrorMessage(
          "Please enter the 6-digit verification code.",
        );
        return;
      }

      if (!emailTokenUserId) {
        setHasError(true);
        setErrorMessage(
          "Your verification session has expired. Please request a new code.",
        );
        return;
      }

      setIsSubmitting(true);

      try {
        await verifyEmailOTP({
          userId: emailTokenUserId,
          secret: cleanOTP,
        });

        setEmailVerified(true);
        setStep(3);

        toast.success(
          "Email verified successfully!",
        );
      } catch (error: any) {
        console.error(
          "VERIFY OTP ERROR:",
          error,
        );

        const message =
          error?.message ||
          "Invalid or expired verification code.";

        setHasError(true);
        setErrorMessage(message);

        toast.error(message);
      } finally {
        setIsSubmitting(false);
      }

      return;
    }

    /*
     * ==========================================
     * STEP 3 — NAME + USERNAME
     * ==========================================
     */

    if (step === 3) {
      const cleanName = name.trim();

      const cleanUsername = username
        .trim()
        .toLowerCase();

      if (cleanName.length < 2) {
        setHasError(true);
        setErrorMessage(
          "Please enter your full name.",
        );
        return;
      }

      if (cleanUsername.length < 2) {
        setHasError(true);
        setErrorMessage(
          "Username must be at least 2 characters.",
        );
        return;
      }

      if (cleanUsername.length > 25) {
        setHasError(true);
        setErrorMessage(
          "Username must be 25 characters or less.",
        );
        return;
      }

      /*
       * Letters with optional single dots between them.
       *
       * Examples:
       * wayne
       * wayne.okoth
       * crazy.swazy
       *
       * Invalid:
       * .wayne
       * wayne.
       * wayne..okoth
       * wayne123
       */

      if (
        !/^[a-z]+(?:\.[a-z]+)*$/.test(
          cleanUsername,
        )
      ) {
        setHasError(true);
        setErrorMessage(
          "Username can only contain lowercase letters and single dots.",
        );
        return;
      }

      const reserved = [
        "memeflix",
        "memeflixx",
        "memeflixxx",
        "memefliix",
        "memefliixx",
        "memefl1x",
        "memefl1xx",
      ];

      if (
        reserved.includes(cleanUsername)
      ) {
        setHasError(true);
        setErrorMessage(
          "That username is reserved.",
        );
        return;
      }

      setName(cleanName);
      setUsername(cleanUsername);
      setStep(4);

      return;
    }

    /*
     * ==========================================
     * STEP 4 — PASSWORD
     * ==========================================
     */

    if (step === 4) {
      if (!emailVerified) {
        setHasError(true);
        setErrorMessage(
          "Please verify your email first.",
        );

        setStep(2);
        return;
      }

      if (password.length < 8) {
        setHasError(true);
        setErrorMessage(
          "Password must be at least 8 characters.",
        );
        return;
      }

      if (password !== confirmPassword) {
        setHasError(true);
        setErrorMessage(
          "Passwords do not match.",
        );
        return;
      }

      setIsSubmitting(true);

      try {
        const newUser =
          await completeEmailSignup({
            name: name.trim(),
            username: username
              .trim()
              .toLowerCase(),
            password,
          });

        if (!newUser) {
          throw new Error(
            "Failed to complete your account.",
          );
        }

        const loggedIn =
          await checkAuthUser();

        if (!loggedIn) {
          throw new Error(
            "Account was created, but authentication could not be verified.",
          );
        }

        setIsSuccess(true);

        toast.success(
          "Account created successfully!",
        );

        setTimeout(() => {
          navigate("/home", {
            replace: true,
          });
        }, 900);
      } catch (error: any) {
        console.error(
          "COMPLETE SIGNUP ERROR:",
          error,
        );

        const message =
          error?.message ||
          "Something went wrong while creating your account.";

        setHasError(true);
        setErrorMessage(message);

        toast.error(message);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  /*
   * =========================================================
   * RESEND OTP
   * =========================================================
   */

  const handleResendOTP = async () => {
    if (!email) {
      return;
    }

    /*
     * 12-hour lock
     */

    if (isOtpLocked) {
      const message = getLockMessage();

      setHasError(true);
      setErrorMessage(message);

      toast.error(message);

      return;
    }

    /*
     * 24-second cooldown
     */

    if (otpResendIn > 0) {
      return;
    }

    /*
     * 5-request limit
     */

    if (otpRequestCount >= OTP_MAX_REQUESTS) {
      const lockedUntil =
        Date.now() + OTP_LOCK_DURATION;

      setOtpLockedUntil(lockedUntil);

      saveOtpLimit({
        count: otpRequestCount,
        lockedUntil,
      });

      const message =
        "Too many code requests. Try again later.";

      setHasError(true);
      setErrorMessage(message);

      toast.error(message);

      return;
    }

    try {
      clearError();

      setIsSubmitting(true);

      const token = await sendEmailOTP(
        email.trim().toLowerCase(),
      );

      if (!token?.userId) {
        throw new Error(
          "Unable to create a new verification code.",
        );
      }

      recordOtpRequest();

      setEmailTokenUserId(
        token.userId,
      );

      setOtp("");

      startOtpTimer();

      toast.success(
        "A new verification code has been sent.",
      );
    } catch (error: any) {
      console.error(
        "RESEND OTP ERROR:",
        error,
      );

      const message =
        error?.message ||
        "Unable to resend verification code.";

      setHasError(true);
      setErrorMessage(message);

      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /*
   * =========================================================
   * GOOGLE
   * =========================================================
   */

  const handleGoogleSignup = async () => {
    try {
      clearError();

      setIsSubmitting(true);

      await googleSignup();
    } catch (error: unknown) {
      console.error(
        "GOOGLE SIGNUP ERROR:",
        error,
      );

      const message =
        error instanceof Error
          ? error.message
          : "Unable to continue with Google.";

      setIsSubmitting(false);

      setHasError(true);
      setErrorMessage(message);

      toast.error(message);
    }
  };

  /*
   * =========================================================
   * RETURN
   * =========================================================
   */

  return (
    <div
      className={`min-h-screen flex flex-col justify-between transition-colors duration-500 ${currentTheme}`}
    >
      {/* HEADER */}

      <header className="pt-8 sm:pt-12 px-4 text-center text-white z-10 select-none">
        <img
          src={memeflix}
          alt="MEMEFLIX"
          className="memelogo"
        />
      </header>

      {/* MAIN */}

      <main className="auth-main">
        {/* BULL */}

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

            {/* LEFT HORN */}

            <path
              d="M 175 195 C 145 130 190 70 235 125 C 215 150 195 170 175 195 Z"
              fill="url(#hornGrad)"
              stroke="var(--bull-dark)"
              strokeWidth="3"
            />

            {/* RIGHT HORN */}

            <path
              d="M 425 195 C 455 130 410 70 365 125 C 385 150 405 170 425 195 Z"
              fill="url(#hornGrad)"
              stroke="var(--bull-dark)"
              strokeWidth="3"
            />

            {/* BODY */}

            <path
              d="M 20 460 C 20 230 130 175 300 175 C 470 175 580 230 580 460 Z"
              className="bull-body-fill"
            />

            {/* HAIR */}

            <path
              d="M 270 175 C 290 145 310 145 330 175 C 315 170 285 170 270 175 Z"
              className="bull-tuft-fill"
            />

            {/* LEFT EAR */}

            <ellipse
              cx="160"
              cy="205"
              rx="26"
              ry="14"
              transform="rotate(-20 160 205)"
              className="bull-tuft-fill"
            />

            {/* RIGHT EAR */}

            <ellipse
              cx="440"
              cy="205"
              rx="26"
              ry="14"
              transform="rotate(20 440 205)"
              className="bull-tuft-fill"
            />

            {/* LEFT EYE */}

            <g transform="translate(252, 222)">
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="#ffffff"
                stroke="var(--bull-dark)"
                strokeWidth="4"
              />

              {(!isEyesCovered ||
                animalWatchingOtp) && (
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
                  isEyesCovered ||
                  blinking
                    ? "eyelid-closed"
                    : "eyelid-open"
                }`}
              />

              {(isEyesCovered ||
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
                x1="-24"
                y1="-27"
                x2="20"
                y2="-27"
                className={`bull-dark-stroke ${brows.left}`}
                strokeWidth="7"
                strokeLinecap="round"
              />
            </g>

            {/* RIGHT EYE */}

            <g transform="translate(348, 222)">
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="#ffffff"
                stroke="var(--bull-dark)"
                strokeWidth="4"
              />

              {(!isEyesCovered ||
                isPeeking ||
                animalWatchingOtp) && (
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
                  (isEyesCovered &&
                    !isPeeking) ||
                  blinking
                    ? "eyelid-closed"
                    : "eyelid-open"
                }`}
              />

              {((isEyesCovered &&
                !isPeeking) ||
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

            {/* NOSE */}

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

            {/* ARMS */}

            <path
              d="M 120 325 Q 20 330 150 430"
              className="bull-arm bull-arm-right"
            />

            <path
              d="M 480 325 Q 580 330 450 430"
              className="bull-arm bull-arm-left"
            />
          </svg>

          {/* INPUT PANEL */}

          <div className="auth-panel">
            <form
              id="signup-form"
              onSubmit={handleSignupSubmit}
              className="auth-form"
            >
              {/* STEP 1 */}

              {step === 1 && (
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
                      isBusy ||
                      isSuccess ||
                      isOtpLocked
                    }
                    autoComplete="email"
                  />
                </div>
              )}

              {/* STEP 2 */}

              {step === 2 && (
                <OtpVerification
                  value={otp}
                  email={email}
                  disabled={
                    isBusy ||
                    isSuccess ||
                    isOtpLocked
                  }
                  verifying={isVerifyingOTP}
                  error={hasError}
                  onChange={(value) => {
                    setOtp(value);
                    clearError();
                    updatePupil(value);
                  }}
                  onResend={handleResendOTP}
                />
              )}

              {/* STEP 3 */}

              {step === 3 && (
                <>
                  <div className="auth-field">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={name}
                      onChange={handleNameChange}
                      onFocus={() =>
                        handleFocus("name")
                      }
                      onBlur={handleBlur}
                      className="auth-input"
                      disabled={
                        isBusy || isSuccess
                      }
                      autoComplete="name"
                    />
                  </div>

                  <div className="auth-field">
                    <input
                      type="text"
                      required
                      placeholder="Username"
                      value={username}
                      onChange={
                        handleUsernameChange
                      }
                      onFocus={() =>
                        handleFocus(
                          "username",
                        )
                      }
                      onBlur={handleBlur}
                      className="auth-input"
                      disabled={
                        isBusy || isSuccess
                      }
                      autoComplete="username"
                    />
                  </div>
                </>
              )}

              {/* STEP 4 */}

              {step === 4 && (
                <>
                  <div className="auth-field relative">
                    <input
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      required
                      placeholder="Password"
                      value={password}
                      onChange={
                        handlePasswordChange
                      }
                      onFocus={() =>
                        handleFocus(
                          "password",
                        )
                      }
                      onBlur={handleBlur}
                      className="auth-input"
                      disabled={
                        isBusy || isSuccess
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
                      placeholder="Confirm Password"
                      value={
                        confirmPassword
                      }
                      onChange={
                        handleConfirmPasswordChange
                      }
                      onFocus={() =>
                        handleFocus(
                          "confirmPassword",
                        )
                      }
                      onBlur={handleBlur}
                      className="auth-input"
                      disabled={
                        isBusy || isSuccess
                      }
                      autoComplete="new-password"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (prev) => !prev,
                      )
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

          {/* ERROR */}

          {hasError && (
            <div className="auth-error">
              ⚠️ {errorMessage}
            </div>
          )}

          {/* LOCK MESSAGE */}

          {step === 2 &&
            isOtpLocked &&
            !hasError && (
              <div className="auth-error">
                ⚠️ {getLockMessage()}
              </div>
            )}

          {/* ACTION BUTTON */}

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
              form="signup-form"
              disabled={
                isBusy ||
                isSuccess ||
                (step === 1 &&
                  isOtpLocked)
              }
              className="btn-action flex-1 py-1.5 sm:py-2 text-white font-bold text-xs sm:text-sm tracking-widest rounded uppercase select-none cursor-pointer flex items-center justify-center gap-1 disabled:opacity-60"
            >
              {isBusy ? (
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse delay-100" />
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse delay-200" />
                </span>
              ) : isSuccess ? (
                "✓ Done"
              ) : step === 1 ? (
                isOtpLocked ? (
                  "Try Later"
                ) : (
                  "Send Code"
                )
              ) : step === 2 ? (
                "Verify Email"
              ) : step === 3 ? (
                "Next"
              ) : (
                "Create Account"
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

        {/* PROGRESS */}

        <div className="flex justify-center gap-2 mb-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className={`h-1 rounded-full transition-all duration-300 ${
                item === step
                  ? "w-8 bg-white"
                  : item < step
                  ? "w-5 bg-white/70"
                  : "w-5 bg-white/20"
              }`}
            />
          ))}
        </div>

        {/* OTP STATUS */}

        {step === 2 && !isOtpLocked && (
          <div className="text-center text-xs text-white/50 mb-2">
            {otpRequestCount}/{OTP_MAX_REQUESTS} code
            requests used
          </div>
        )}
      </main>

      {/* FOOTER TEXT */}

      <p className="text-lg sm:text-2xl font-light tracking-wide mt-1 sm:mt-2 text-white/90 text-center">
        {isSuccess
          ? "Your account is ready!"
          : step === 1
          ? "create your account"
          : step === 2
          ? "check your email"
          : step === 3
          ? "tell us about you"
          : "secure your account"}
      </p>

      {/* FOOTER */}

      <footer className="py-4 sm:py-6 h-34 px-4 text-center z-10">
       <div className="easti">

        <button
          type="button"
          onClick={handleGoogleSignup}
          disabled={isBusy || isSuccess}
          className="
            flex w-full items-center justify-center gap-3
            rounded-full border border-white/10
            bg-white/[0.05] py-3
            text-sm font-medium text-white
            transition-all duration-300
            hover:bg-white/[0.09]
            hover:border-white/20
            disabled:opacity-50
          "
        >
          {/* Google icon */}
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fill="#4285F4"
              d="M21.8 12.23c0-.79-.07-1.55-.2-2.28H12v4.31h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.67Z"
            />
            <path
              fill="#34A853"
              d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.07.97-3.46.97-2.66 0-4.91-1.8-5.72-4.22H2.87v2.64A10.2 10.2 0 0 0 12 22Z"
            />
            <path
              fill="#FBBC05"
              d="M6.28 13.72A6.13 6.13 0 0 1 5.96 12c0-.6.11-1.18.32-1.72V7.64H2.87A10 10 0 0 0 2 12c0 1.61.39 3.13 1.07 4.36l3.21-2.64Z"
            />
            <path
              fill="#EA4335"
              d="M12 6.06c1.5 0 2.84.52 3.9 1.54l2.92-2.92C17.06 2.99 14.76 2 12 2a10.2 10.2 0 0 0-9.13 5.64l3.21 2.64C6.89 7.86 9.14 6.06 12 6.06Z"
            />
          </svg>

          Continue with Google
        </button>

        <p className="text-center text-xs text-white/40">
          Already have an account?{" "}
          <Link
            to="/sign-in"
            className="font-medium text-white hover:text-white/60 transition-colors"
          >
            Sign in
          </Link>
        </p>

      </div>
      </footer>

      {/* SUCCESS MODAL */}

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
              Account Created
            </h3>

            <p className="text-sm text-gray-500 mt-2 mb-6">
              Welcome{" "}
              <strong className="text-gray-700">
                {username || name}
              </strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default SignupForm;