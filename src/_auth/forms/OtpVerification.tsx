import { useEffect, useRef, useState } from "react";
import "../../styles/OtpVerfication.css";

type OtpVerificationProps = {
  value: string;
  email: string;
  disabled?: boolean;
  verifying?: boolean;
  error?: boolean;
  onChange: (value: string) => void;
  onResend?: () => void | Promise<void>;
};

const OtpVerification = ({
  value,
  email,
  disabled = false,
  verifying = false,
  error = false,
  onChange,
  onResend,
}: OtpVerificationProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [resendIn, setResendIn] = useState(24);

  /*
   * Start resend countdown when the component appears.
   */
  useEffect(() => {
    if (resendIn <= 0) return;

    const timer = window.setInterval(() => {
      setResendIn((current) => {
        if (current <= 1) {
          window.clearInterval(timer);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [resendIn]);

  /*
   * Focus the real input when an error happens.
   */
  useEffect(() => {
    if (error && !disabled) {
      inputRef.current?.focus();
    }
  }, [error, disabled]);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const cleanValue = event.target.value
      .replace(/\D/g, "")
      .slice(0, 6);

    onChange(cleanValue);
  };

  const handleResend = async () => {
    if (resendIn > 0 || disabled) {
      return;
    }

    if (!onResend) return;

    await onResend();

    setResendIn(24);

    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const focusInput = () => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  };

  const getPhaseClass = () => {
    if (verifying) {
      return "otpv-verifying";
    }

    if (error) {
      return "otpv-error";
    }

    if (value.length > 0) {
      return "otpv-filling";
    }

    return "otpv-idle";
  };

  return (
    <div className={`otpv ${getPhaseClass()}`}>
      <span className="pocha">code sent to</span>

      <p className="otpv-email">{email}</p>

      <div
        className="otpv-input-area"
        onClick={focusInput}
        role="presentation"
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={value}
          onChange={handleChange}
          disabled={disabled}
          aria-label="6-digit verification code"
          className="otpv-real-input"
        />

        <div className="otpv-boxes">
          {Array.from({ length: 6 }).map((_, index) => {
            const digit = value[index] ?? "";

            const isActive =
              index === value.length &&
              value.length < 6 &&
              !verifying;

            return (
              <div
                key={index}
                className={`otpv-box ${
                  digit ? "otpv-box-filled" : ""
                } ${isActive ? "otpv-box-active" : ""}`}
              >
                {digit || (isActive ? "•" : "")}
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={handleResend}
        disabled={disabled || resendIn > 0 || !onResend}
        className="otpv-resend"
      >
        {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
      </button>
    </div>
  );
};

export default OtpVerification;