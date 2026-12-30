import { Apple, Ham, Milk, ShoppingBasket, Snowflake, SprayCan } from "lucide-react";

const FEATURE_ICONS = {
  fresh: Apple,
  milk: Milk,
  grocery: ShoppingBasket,
  frozen: Snowflake,
  detergents_paper: SprayCan,
  delicassen: Ham,
};

/** Biểu tượng của nhóm hàng. Chỉ để nhận ra nhanh, luôn đứng cạnh tên nên không cần đọc lên. */
export function FeatureIcon({ name, size = 18, ...props }) {
  const Icon = FEATURE_ICONS[name];
  return <Icon className="feature-icon" size={size} aria-hidden="true" {...props} />;
}
