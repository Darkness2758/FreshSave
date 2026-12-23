export type UserRole = "CUSTOMER" | "SHOP" | "ADMIN";
export type ShopStatus = "PENDING" | "APPROVED" | "REJECTED";
export type OrderStatus = "RESERVED" | "PICKED_UP" | "NO_SHOW" | "CANCELLED";

export interface Shop {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  description: string;
  address: string;
  neighborhood: string;
  fssaiNumber: string;
  status: ShopStatus;
  rejectionReason: string | null;
  logoUrl: string | null;
  closingTime: string;
  createdAt?: string;
  owner?: {
    fullName: string;
    email: string;
    phone: string;
  };
  _count?: {
    listings: number;
    orders: number;
  };
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  shop: Shop | null;
}

export interface Listing {
  id: string;
  shopId: string;
  title: string;
  description: string;
  category: string;
  isSurpriseBag: boolean;
  allergens: string[];
  isVeg: boolean;
  originalPricePaise: number;
  discountedPricePaise: number;
  quantityTotal: number;
  quantityAvailable: number;
  pickupStart: string;
  pickupEnd: string;
  useByTime: string;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  shop?: {
    id: string;
    name: string;
    category: string;
    description?: string;
    address: string;
    neighborhood: string;
    fssaiNumber: string;
    closingTime: string;
  };
}

export interface Order {
  id: string;
  customerId: string;
  shopId: string;
  listingId: string;
  quantity: number;
  unitPricePaise: number;
  totalAmountPaise: number;
  originalTotalPaise: number;
  commissionPaise: number;
  shopEarningsPaise: number;
  pickupCode: string;
  status: OrderStatus;
  paymentMethod: string;
  pickupWindowStart: string;
  pickupWindowEnd: string;
  verifiedAt: string | null;
  createdAt: string;
  customer?: {
    fullName: string;
    email: string;
    phone?: string;
  };
  listing?: {
    id?: string;
    title: string;
    imageUrl?: string | null;
    isSurpriseBag?: boolean;
    isVeg?: boolean;
    useByTime?: string;
  };
  shop?: {
    id: string;
    name: string;
    address?: string;
    neighborhood?: string;
    category?: string;
  };
}

export interface PublicStats {
  mealsSaved: number;
  savedPaise: number;
  activeListings: number;
  approvedShops: number;
  neighborhood: string;
}
