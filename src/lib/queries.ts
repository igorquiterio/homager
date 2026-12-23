import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Member, Product, ShoppingItem } from "./types";

export const PRODUCT_COLUMNS =
  "id, name, brand, category, unit, units_per_package, quantity, min_quantity, ideal_quantity, image_url, product_barcodes(code)";

// As consultas são limitadas à casa pela política de acesso do banco.
export const getProducts = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select(PRODUCT_COLUMNS).order("name").returns<Product[]>();
  if (error) throw error;
  return data;
});

export const getShoppingItems = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shopping_items").select("id, product_id, name, quantity").order("created_at").returns<ShoppingItem[]>();
  if (error) throw error;
  return data;
});

export const getMembers = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("household_members")
    .select("user_id, role, profiles(name, email, avatar_url)").order("joined_at").returns<Member[]>();
  if (error) throw error;
  return data;
});
