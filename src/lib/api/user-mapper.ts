import type { User, UserRole } from "@/types";

/** Raw user shape returned by the Laravel UserResource (snake_case). */
export interface ApiUser {
  id: string;
  email: string;
  phone_number?: string | null;
  first_name: string;
  last_name: string;
  full_name?: string;
  role: UserRole;
  is_verified: boolean;
  is_active: boolean;
  avatar_url?: string | null;
  country: string;
  city?: string | null;
  province?: string | null;
  address?: string | null;
  created_at?: string;
}

export function mapApiUserToUser(apiUser: ApiUser): User {
  return {
    id: apiUser.id,
    email: apiUser.email,
    phoneNumber: apiUser.phone_number ?? null,
    firstName: apiUser.first_name,
    lastName: apiUser.last_name,
    role: apiUser.role,
    isVerified: apiUser.is_verified,
    isActive: apiUser.is_active,
    avatarUrl: apiUser.avatar_url ?? null,
    country: apiUser.country,
    city: apiUser.city ?? null,
    province: apiUser.province ?? null,
    address: apiUser.address ?? null,
    createdAt: apiUser.created_at ?? new Date().toISOString(),
  };
}
