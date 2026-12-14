import type { FC, ReactNode } from "react";
import "../../styles/ChannelHeader.css";
import mboto from "../public/assets/images/boov.jpg";
import plugins from "../public/assets/icons/plugins.png";
import plugs from "../public/assets/icons/plugs.png";


import {
  FaGithub,
  FaInstagram,
  FaWhatsapp,
  FaYoutube,
  FaSpotify,
  FaPinterest,
  FaSnapchatGhost,
  FaTelegramPlane,
} from "react-icons/fa";

import {
  FaXTwitter,
  FaTiktok,
  FaApple,
} from "react-icons/fa6";

import { Globe } from "lucide-react";

export interface VideoItem {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: string;
  views?: string;
  age?: string;
  isMix?: boolean;
}

export interface ChannelHeaderProps {
  name: string;
  handle: string;
  subscribers: string;
  videoCount: number;
  avatarSrc: string;
  bannerSrc: string;
  verified?: boolean;
  subscribed?: boolean;
  videos: VideoItem[];
}

const Icon: FC<{
  children: ReactNode;
  size?: number;
}> = ({ children, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);



const ChevronDown = () => (
  <Icon size={20}>
    <path d="m6 9 6 6 6-6" />
  </Icon>
);

const ChevronRight = () => (
  <Icon>
    <path d="m9 6 6 6-6 6" />
  </Icon>
);

const MixIcon = () => (
  <Icon size={20}>
    <circle cx="12" cy="12" r="2" />
    <path d="M7.8 7.8a6 6 0 0 0 0 8.4" />
    <path d="M16.2 7.8a6 6 0 0 1 0 8.4" />
    <path d="M4.9 4.9a10 10 0 0 0 0 14.2" />
    <path d="M19.1 4.9a10 10 0 0 1 0 14.2" />
  </Icon>
);

const MusicCircle = () => (
  <Icon size={20}>
    <circle cx="12" cy="12" r="10" />
    <path d="m10 8 6 4-6 4z" fill="currentColor" />
  </Icon>
);

const DotsIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

const VerifiedBadge = () => (
  <span
    className="ch-verified"
    title="Verified artist"
    aria-label="Verified artist"
  >
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="#0f0f0f"
      aria-hidden="true"
    >
      <path d="M9 17V6l9-2v11a3 3 0 1 1-2-2.8V7.3L11 8.4V17a3 3 0 1 1-2-2.8z" />
    </svg>
  </span>
);

const ChannelHeader: FC<ChannelHeaderProps> = ({
  name,
  handle,
  verified = true,
  subscribed = true,
}) => {


  return (
    <section
      className="ch"
      aria-label={`${name} channel`}
    >
      {/* =====================================================
          BANNER — KEEPING YOUR EXISTING PHOTO LOGIC
      ====================================================== */}
      <div className="ch__banner" aria-hidden="true">
        <img src={mboto} alt="" />
      </div>

      <div className="ch__inner">

        {/* =================================================
            PROFILE HEADER
        ================================================== */}
        <header className="ch__head">

          {/* LEFT: AVATAR */}
          <img
            className=" wavy-circle"
            src={mboto}
            alt={`${name} avatar`}
          />

          {/* RIGHT TOP: PROFILE INFO */}
          <div className="ch__meta">
            <h1 className="ch__title">
              {name}

              {verified && <VerifiedBadge />}
            </h1>

            <p className="ch__stats">
              <span>{handle}</span>

              <br/>

              <span>
                hii ndio bio nguya, follow and subscribe
              </span>

             <br/>

              <div className="thayo">
              <button className="ch__btn" title="Website">
                <Globe size={19} />
              </button>

              <button className="ch__btn" title="GitHub">
                <FaGithub />
              </button>

              <button className="ch__btn" title="Instagram">
                <FaInstagram />
              </button>

              <button className="ch__btn" title="WhatsApp">
                <FaWhatsapp />
              </button>

              <button className="ch__btn" title="X">
                <FaXTwitter />
              </button>

              <button className="ch__btn" title="YouTube">
                <FaYoutube />
              </button>

              <button className="ch__btn" title="Spotify">
                <FaSpotify />
              </button>

              <button className="ch__btn" title="Apple Music">
                <FaApple />
              </button>

              <button className="ch__btn" title="Pinterest">
                <FaPinterest />
              </button>

              <button className="ch__btn" title="Snapchat">
                <FaSnapchatGhost />
              </button>

              <button className="ch__btn" title="TikTok">
                <FaTiktok />
              </button>

              <button className="ch__btn" title="Telegram">
                <FaTelegramPlane />
              </button>
            </div>
            </p>
          </div>

          {/* RIGHT BOTTOM: ACTIONS */}
          <div
            className="ch__actions"
            role="group"
            aria-label="Channel actions"
          >
            <button
              type="button"
              className="ch__btn ch__btn--sub"
            >
              <span className="ch__btn-label">
                {subscribed ? "Plugged in" : "Plug in "}
              </span>

              <ChevronDown />
            </button>

            <button
              type="button"
              className="ch__btn"
            >
              <img
              src={plugins}
              alt=""
              className="damian"
              />
              pluged in
            </button>

            <button
              type="button"
              className="ch__btn"
            >
              <img
              src={plugs}
              alt=""
              className="damian"
              />
              plugs
            </button>

            <button
              type="button"
              className="ch__btn"
            >
              <MixIcon />
              Imp
            </button>

          </div>
        </header>

        {/* =================================================
            VIDEO RAIL
        ================================================== */}
        

      </div>
    </section>
  );
};

export default ChannelHeader;