import { useEffect, useState } from "react";
import { FiShoppingCart } from "react-icons/fi";
import MenuContainer from "../components/menu/MenuContainer";
import CustomerLookup from "../components/menu/CustomerLookup";
import RewardSelector from "../components/menu/RewardSelector";
import CartInfo from "../components/menu/CartInfo";
import Bill from "../components/menu/Bill";
import CartDrawer from "../components/v2/CartDrawer";
import CheckoutBar from "../components/v2/CheckoutBar";
import { useSelector } from "react-redux";
import { useV2Ui } from "../hooks/useV2Ui";

const MenuOrder = () => {
  const { v2UiEnabled } = useV2Ui();
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const cartItems = useSelector((state) => state.cart);

  useEffect(() => {
    document.title = "POS | Menu";
  }, []);

  const handleCartClick = () => {
    setCartDrawerOpen(true);
  };

  const itemCount = cartItems?.items?.length || 0;
  const useV2MobileCart = v2UiEnabled;

  return (
    <section className="bg-surface-raised pb-20 flex flex-col lg:flex-row gap-3 min-h-screen relative">
      {/* Left Div - Menu Container */}
      <div className="flex-1 lg:flex-[3]">
        <MenuContainer />
      </div>

      {/* Right Div - Cart Section (Hidden on mobile) */}
      <div className="hidden lg:flex lg:flex-[1] bg-surface mt-4 mr-3 rounded-lg pt-2 flex-col">
        <CustomerLookup />
        <RewardSelector />
        <hr className="border-surface-hover border-t-2" />
        <CartInfo />
        <hr className="border-surface-hover border-t-2" />
        <Bill />
      </div>

      <>
        {useV2MobileCart && (
          <CheckoutBar
            onOpenCart={() => setCartDrawerOpen(true)}
            hidden={cartDrawerOpen}
          />
        )}
        <CartDrawer
          isOpen={cartDrawerOpen}
          onClose={() => setCartDrawerOpen(false)}
        />
      </>

      {/* Mobile: FAB to cart when V1 (desktop shows cart panel) */}
      {!useV2MobileCart && (
        <button
          type="button"
          onClick={handleCartClick}
          aria-label="Open cart"
          className="lg:hidden fixed z-40 bottom-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))] right-[max(1.5rem,calc(env(safe-area-inset-right,0px)+1rem))] flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-950/50 ring-2 ring-emerald-300/70 active:scale-95 transition-transform"
        >
          <span className="relative inline-flex">
            <FiShoppingCart size={24} />
            {itemCount > 0 && (
              <span className="absolute -top-2 -right-2 min-w-[1.125rem] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </span>
        </button>
      )}
    </section>
  );
};

export default MenuOrder;
