import { FaUserCircle } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { IoLogOut } from "react-icons/io5";
import { logoutUser, removeUser } from "../../redux/slices/userSlice";
import { useNavigate } from "react-router-dom";
import { clearAuthData } from "../../utils/auth";
import { MdDashboard, MdPerson, MdSettings, MdKeyboardArrowDown } from "react-icons/md";
import { useState, useRef, useEffect } from "react";

import { ROUTES } from "../../constants";
import { canManageStore } from "@/constants/roles";
import StoreSwitcher from "./StoreSwitcher";
import { clearStore } from "../../redux/slices/storeSlice";

const Header = () => {
  const userData = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    const headerElement = headerRef.current;
    if (!headerElement) return undefined;

    const rootStyle = document.documentElement.style;
    const updateHeaderHeight = () => {
      rootStyle.setProperty("--app-header-height", `${headerElement.offsetHeight}px`);
    };
    updateHeaderHeight();

    const resizeObserver = new ResizeObserver(updateHeaderHeight);
    resizeObserver.observe(headerElement);
    return () => {
      resizeObserver.disconnect();
      rootStyle.removeProperty("--app-header-height");
    };
  }, []);

  const handleLogout = () => {
    dispatch(logoutUser())
      .unwrap()
      .then(() => {
        clearAuthData();
        dispatch(clearStore());
        navigate(ROUTES.AUTH);
      })
      .catch((error) => {
        console.log(error);
        clearAuthData();
        dispatch(removeUser());
        dispatch(clearStore());
        navigate(ROUTES.AUTH);
      });
  };

  const toggleUserMenu = () => {
    setShowUserMenu(!showUserMenu);
  };

  const handleMenuClick = (route) => {
    navigate(route);
    setShowUserMenu(false);
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <header ref={headerRef} className="sticky top-0 z-40 flex justify-between items-center py-4 px-4 md:px-8 bg-surface/95 backdrop-blur-sm border-b border-surface">
      <StoreSwitcher />

      {/* LOGGED USER DETAILS */}
      <div className="flex items-center gap-2 md:gap-4">
        {canManageStore(userData.role) && (
          <div onClick={() => navigate("/dashboard")} className="bg-surface-raised rounded-[15px] p-2 md:p-3 cursor-pointer">
            <MdDashboard className="text-content text-xl md:text-2xl" />
          </div>
        )}
        
        {/* User Profile Section with Dropdown */}
        <div className="relative" ref={userMenuRef}>
          <div 
            onClick={toggleUserMenu}
            className="flex items-center gap-2 md:gap-3 cursor-pointer bg-surface-raised rounded-[15px] p-2 md:p-3 hover:bg-surface-input transition-colors"
          >
            <FaUserCircle className="text-content text-2xl md:text-4xl" />
            <div className="hidden lg:flex flex-col items-start">
              <h1 className="text-md text-content font-semibold tracking-wide">
                {userData.name || "TEST USER"}
              </h1>
              <p className="text-xs text-content-muted font-medium">
                {userData.role || "Role"}
              </p>
            </div>
            <MdKeyboardArrowDown 
              className={`text-content transition-transform duration-200 hidden md:block ${
                showUserMenu ? 'rotate-180' : ''
              }`}
              size={20}
            />
          </div>

          {/* Dropdown Menu */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-surface-raised rounded-lg border border-line shadow-xl z-50">
              {/* User Info Header */}
              <div className="px-4 py-3 border-b border-line">
                <p className="text-content font-medium text-sm">Signed in as</p>
                <p className="text-content-muted text-xs">{userData.email || "user@example.com"}</p>
              </div>

              {/* Menu Items */}
              <div className="py-2">
                <button
                  onClick={() => handleMenuClick(ROUTES.ACCOUNT_SETTINGS)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-content hover:bg-surface-input transition-colors text-left"
                >
                  <MdPerson size={18} className="text-content-muted" />
                  <span className="text-sm">Account Settings</span>
                </button>
                
                <button
                  onClick={() => handleMenuClick(ROUTES.SETTINGS)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-content hover:bg-surface-input transition-colors text-left"
                >
                  <MdSettings size={18} className="text-content-muted" />
                  <span className="text-sm">Settings</span>
                </button>
              </div>

              {/* Divider */}
              <div className="border-t border-line"></div>

              {/* Logout Button */}
              <div className="py-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-surface-input transition-colors text-left"
                >
                  <IoLogOut size={18} />
                  <span className="text-sm">Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
