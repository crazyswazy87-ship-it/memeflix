import { useState } from "react"
import { useNavigate, useLocation } from "react-router-dom"

import home from "../../../public/assetss/icons/home-smile-svgrepo-com.svg"
import memelords from "../../../public/assetss/icons/users-group-rounded-svgrepo-com (2).svg"
import explore from "../../../public/assetss/icons/slider-horizontal-1-svgrepo-com.svg"
import saved from "../../../public/assetss/icons/archive-1-svgrepo-com (2).svg"
import publish from "../../../public/assetss/icons/gallery-add-svgrepo-com (1).svg"

/* ------------------------------------------------------------------ */
/* BottomNavBar                                                       */
/* ------------------------------------------------------------------ */

interface NavItem {
  id: string
  label: string
  icon: string
  route: string
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    label: "Home",
    icon: home,
    route: "/home",
  },
  {
    id: "explore",
    label: "Explore",
    icon: explore,
    route: "/explore",
  },
  {
    id: "memelords",
    label: "Memelords",
    icon: memelords,
    route: "/all-users",
  },
  {
    id: "saved",
    label: "Saved",
    icon: saved,
    route: "/saved",
  },
  {
    id: "publish",
    label: "Publish",
    icon: publish,
    route: "/create-post",
  },
]

interface BottomNavBarProps {
  defaultActive?: string
  onChange?: (id: string) => void
  className?: string
}

export function BottomNavBar({
  defaultActive = "home",
  onChange,
  className = "",
}: BottomNavBarProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [active, setActive] = useState(defaultActive)

  const handleSelect = (item: NavItem) => {
    setActive(item.id)
    onChange?.(item.id)

    // Navigate to the same route as the LeftSidebar
    navigate(item.route)
  }

  return (
    <nav className={`navbottom ${className}`}>
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.route ||
          (item.route !== "/" && pathname.startsWith(item.route))

        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isActive}
            aria-label={item.label}
            onClick={() => handleSelect(item)}
            className={`ndanasu ${
              isActive ? "active" : ""
            }`}
          >
            <img
              src={item.icon}
              alt={item.label}
              className="h-7 w-7 shrink-0 object-contain"
            />

            <span
              className={`text-sm font-medium transition-all duration-300 ${
                isActive
                  ? "max-w-[80px] opacity-100 text-white"
                  : "max-w-0 overflow-hidden opacity-0 text-white"
              }`}
            >
              {item.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
