/**
 * Local food database (works with no external service).
 *
 * All values are TYPICAL ESTIMATES compiled by the DANG IT. team from general
 * food-composition knowledge, rounded, and labelled "estimated". They are
 * not brand-verified. Takeaway items are generic — DANG IT. never claims a
 * restaurant's exact nutrition; check the outlet's published information.
 * Allergen tags reflect typical recipes only ("typical" certainty): always
 * check labels. Items with "unknown" certainty are flagged in the UI.
 */
import type { Allergy, FoodItem, MealSlot, Nutrients } from "./types";

const SRC = "DANG IT. typical-value estimate (not brand-verified)";

type Storage = FoodItem["storage"];

function f(
  id: string,
  name: string,
  serving: string,
  [kcal, protein, carbs, fat, fibre]: [number, number, number, number, number],
  tags: string[],
  allergens: string[] = [],
  storage: Storage = "refrigerated",
  extra: Partial<FoodItem> = {},
): FoodItem {
  return { id, name, serving, kcal, protein, carbs, fat, fibre, tags, allergens, allergenCertainty: "typical", source: SRC, verification: "estimated", storage, ...extra };
}

export const ALLERGENS = [
  { key: "gluten", label: "Gluten" },
  { key: "wheat", label: "Wheat" },
  { key: "milk", label: "Milk / dairy" },
  { key: "egg", label: "Egg" },
  { key: "peanut", label: "Peanut" },
  { key: "tree_nut", label: "Tree nuts" },
  { key: "soy", label: "Soy" },
  { key: "fish", label: "Fish" },
  { key: "shellfish", label: "Shellfish / crustacea" },
  { key: "sesame", label: "Sesame" },
  { key: "lupin", label: "Lupin" },
] as const;

const GW = ["gluten", "wheat"];

export const FOODS: FoodItem[] = [
  // Indian
  f("dal", "Dal (plain, cooked)", "1 cup (~200 g)", [200, 12, 30, 4, 7], ["indian", "vegetarian", "vegan", "high_fibre"]),
  f("dal_tadka", "Dal tadka", "1 cup", [250, 12, 30, 9, 7], ["indian", "vegetarian"]),
  f("dal_makhani", "Dal makhani", "1 cup", [330, 13, 30, 17, 8], ["indian", "vegetarian"], ["milk"]),
  f("rajma", "Rajma (kidney bean curry)", "1 cup", [260, 13, 40, 6, 11], ["indian", "vegetarian", "vegan", "high_fibre"]),
  f("chole", "Chole (chickpea curry)", "1 cup", [300, 12, 40, 10, 11], ["indian", "vegetarian", "vegan", "high_fibre"]),
  f("rice_white", "White rice, cooked", "1 cup (~185 g)", [240, 4.5, 53, 0.5, 0.6], ["indian", "staple", "vegan", "vegetarian"]),
  f("rice_brown", "Brown rice, cooked", "1 cup (~195 g)", [245, 5.5, 51, 2, 3.5], ["staple", "vegan", "vegetarian"]),
  f("jeera_rice", "Jeera rice", "1 cup", [280, 5, 52, 6, 1], ["indian", "vegetarian"]),
  f("roti", "Roti / chapati", "1 medium (~40 g)", [120, 3.5, 20, 3, 3], ["indian", "staple", "vegetarian", "vegan"], GW),
  f("paratha", "Paratha (plain)", "1 (~60 g)", [220, 5, 30, 9, 3], ["indian", "vegetarian"], [...GW, "milk"]),
  f("sabji_mixed", "Mixed vegetable sabji", "1 cup", [150, 4, 15, 8, 5], ["indian", "vegetarian", "vegan"]),
  f("aloo_sabji", "Aloo sabji", "1 cup", [200, 3, 28, 9, 3], ["indian", "vegetarian", "vegan"]),
  f("bhindi", "Bhindi (okra) sabji", "1 cup", [140, 3, 12, 9, 5], ["indian", "vegetarian", "vegan"]),
  f("paneer", "Paneer", "100 g", [300, 18, 3, 24, 0], ["indian", "vegetarian", "high_protein"], ["milk"]),
  f("tofu", "Tofu, firm", "100 g", [120, 13, 2, 7, 1], ["vegetarian", "vegan", "high_protein"], ["soy"]),
  f("chicken_curry", "Chicken curry", "1 cup", [300, 26, 8, 18, 2], ["indian", "high_protein"]),
  f("tandoori_chicken", "Tandoori chicken", "150 g", [260, 36, 4, 11, 0], ["indian", "high_protein"], ["milk"]),
  f("chicken_grilled", "Grilled chicken breast", "150 g", [250, 46, 0, 6, 0], ["high_protein"]),
  f("curd", "Curd / dahi", "1 cup (~245 g)", [150, 9, 11, 8, 0], ["indian", "vegetarian"], ["milk"]),
  f("raita", "Raita", "½ cup", [70, 3, 5, 3.5, 0.5], ["indian", "vegetarian"], ["milk"]),
  f("khichdi", "Khichdi", "1 cup", [250, 9, 40, 6, 5], ["indian", "vegetarian"]),
  f("atta", "Atta (wholemeal flour), dry", "100 g", [340, 12, 70, 2, 11], ["indian", "pantry", "vegetarian", "vegan"], GW, "shelf_stable"),
  // Breakfast
  f("egg_white", "Boiled egg white", "1 large", [17, 3.6, 0.2, 0, 0], ["breakfast", "high_protein", "vegetarian"], ["egg"]),
  f("egg_whole", "Boiled egg (whole)", "1 large", [75, 6.5, 0.5, 5, 0], ["breakfast", "high_protein", "vegetarian"], ["egg"]),
  f("scrambled", "Scrambled eggs (2 eggs, splash of milk, butter)", "1 serve", [200, 13, 2, 15, 0], ["breakfast", "vegetarian"], ["egg", "milk"]),
  f("omelette", "Omelette (2 eggs)", "1 serve", [190, 13, 1, 14, 0], ["breakfast", "vegetarian"], ["egg"]),
  f("toast_wm", "Wholemeal toast", "1 slice", [85, 4, 14, 1, 2.5], ["breakfast", "vegetarian", "vegan"], GW, "shelf_stable"),
  f("yoghurt_hp", "High-protein yoghurt", "170 g tub", [140, 18, 12, 1.5, 0], ["breakfast", "high_protein", "vegetarian"], ["milk"]),
  f("greek_yoghurt", "Greek yoghurt (plain)", "170 g", [160, 15, 7, 8, 0], ["breakfast", "vegetarian"], ["milk"]),
  f("banana", "Banana", "1 medium", [105, 1.3, 27, 0.4, 3], ["fruit", "portable", "vegan", "vegetarian", "no_cook"], [], "shelf_stable"),
  f("apple", "Apple", "1 medium", [95, 0.5, 25, 0.3, 4.4], ["fruit", "portable", "vegan", "vegetarian", "no_cook"], [], "shelf_stable"),
  f("whey", "Whey protein powder", "1 scoop (~30 g)", [120, 24, 3, 1.5, 0], ["high_protein", "portable"], ["milk"], "shelf_stable", { allergenCertainty: "unknown" }),
  f("milk_rf", "Reduced-fat milk", "250 ml", [120, 9, 12.5, 3.5, 0], ["drink", "vegetarian"], ["milk"]),
  f("coffee_black", "Coffee, black", "1 cup", [2, 0.3, 0, 0, 0], ["drink", "vegan"], [], "buy_and_eat"),
  f("iced_latte", "Iced latte (full-cream milk, unsweetened)", "1 medium", [170, 9, 13, 9, 0], ["drink", "takeaway"], ["milk"], "buy_and_eat"),
  f("breakfast_burrito", "Breakfast burrito (takeaway — generic estimate)", "1", [550, 25, 55, 25, 5], ["breakfast", "takeaway", "chain:guzman_y_gomez"], [...GW, "egg", "milk"], "buy_and_eat"),
  f("oats", "Rolled oats with water", "40 g dry", [150, 5, 27, 3, 4], ["breakfast", "vegan", "vegetarian", "budget"], ["gluten"], "shelf_stable"),
  f("overnight_oats", "Overnight oats (oats, milk, yoghurt)", "1 jar", [300, 15, 42, 7, 4], ["breakfast", "vegetarian", "meal_prep"], ["gluten", "milk"]),
  // Lunch/dinner
  f("sandwich_chicken_salami", "Chicken salami sandwich (wholemeal)", "1", [350, 18, 30, 17, 4], ["lunch", "portable"], [...GW, "milk"]),
  f("sandwich_chicken", "Chicken breast sandwich (wholemeal)", "1", [380, 32, 32, 12, 4], ["lunch", "portable", "high_protein"], GW),
  f("sandwich_tuna", "Tuna sandwich (wholemeal)", "1", [360, 25, 32, 14, 4], ["lunch", "portable"], [...GW, "fish", "egg"]),
  f("tenders_airfried", "Air-fried crumbed chicken tenders", "150 g", [330, 25, 20, 16, 1], ["lunch", "dinner", "air_fryer"], [...GW, "egg"], "frozen"),
  f("wrap_chicken", "Chicken wrap", "1", [420, 30, 40, 14, 4], ["lunch", "portable", "high_protein"], GW),
  f("wrap_tuna", "Tuna wrap (wholemeal)", "1", [380, 26, 38, 12, 4], ["lunch", "portable"], [...GW, "fish"]),
  f("wrap_wm", "Wholemeal wrap", "1", [180, 6, 30, 4, 4], ["pantry", "vegan", "vegetarian"], GW, "shelf_stable"),
  f("pasta", "Pasta, cooked", "1 cup (~140 g)", [220, 8, 43, 1.3, 2.5], ["staple", "vegan", "vegetarian"], GW),
  f("pasta_chicken", "Chicken pasta (home-made)", "1 bowl", [550, 38, 65, 14, 4], ["dinner", "high_protein"], [...GW, "milk"]),
  f("pasta_mince", "Lean mince pasta (bolognese)", "1 bowl", [580, 35, 68, 16, 6], ["dinner", "high_protein"], GW),
  f("roast_chicken", "Roast chicken (no skin)", "150 g", [280, 40, 0, 13, 0], ["dinner", "high_protein", "no_cook"]),
  f("rice_microwave", "Microwave rice pouch", "250 g pouch", [360, 8, 75, 3, 2], ["microwave", "staple", "vegan"], [], "shelf_stable"),
  f("veg_frozen", "Frozen mixed vegetables", "1 cup", [80, 4, 13, 0.5, 5], ["microwave", "vegan", "budget"], [], "frozen"),
  f("ready_meal", "Supermarket ready meal (generic)", "1 pack", [450, 25, 50, 15, 5], ["microwave", "chain:coles", "chain:woolworths", "chain:aldi"], [], "refrigerated", { allergenCertainty: "unknown" }),
  f("salad_chicken", "Chicken salad bowl (supermarket, generic)", "1 bowl", [350, 28, 15, 20, 5], ["lunch", "no_cook", "chain:coles", "chain:woolworths"], [], "refrigerated", { allergenCertainty: "unknown" }),
  f("salad_bag", "Salad leaves", "100 g", [20, 1.5, 3, 0.2, 2], ["vegan", "no_cook"]),
  f("tuna_can", "Tuna in springwater (single can)", "95 g can", [100, 22, 0, 1, 0], ["high_protein", "portable", "no_cook", "shelf_stable"], ["fish"], "shelf_stable"),
  f("protein_bar", "Protein bar (typical)", "1 bar (~60 g)", [220, 20, 22, 7, 3], ["portable", "high_protein", "shelf_stable"], ["milk", "soy"], "shelf_stable", { allergenCertainty: "unknown" }),
  // Takeaway generics
  f("sub_chicken", "6-inch chicken sub (takeaway — generic estimate)", "1", [380, 25, 45, 10, 4], ["takeaway", "chain:subway"], GW, "buy_and_eat"),
  f("burrito_bowl", "Burrito bowl, chicken (takeaway — generic estimate)", "1", [650, 40, 70, 22, 12], ["takeaway", "chain:guzman_y_gomez"], ["milk"], "buy_and_eat", { allergenCertainty: "unknown" }),
  f("burger_grilled", "Grilled chicken burger (takeaway — generic estimate)", "1", [550, 35, 45, 24, 3], ["takeaway", "chain:grilld"], [...GW, "egg", "milk"], "buy_and_eat", { allergenCertainty: "unknown" }),
  f("burger_fastfood", "Fast-food cheeseburger (generic estimate)", "1", [300, 15, 32, 13, 2], ["takeaway", "chain:mcdonalds"], [...GW, "milk", "sesame"], "buy_and_eat", { allergenCertainty: "unknown" }),
  f("fried_chicken", "Fried chicken, 2 pieces (generic estimate)", "2 pieces", [480, 34, 16, 30, 1], ["takeaway", "chain:kfc"], GW, "buy_and_eat", { allergenCertainty: "unknown" }),
  f("chips_small", "Hot chips (small)", "small serve", [250, 3, 32, 12, 3], ["takeaway"], [], "buy_and_eat", { allergenCertainty: "unknown" }),
  // International & pantry
  f("hummus", "Hummus", "2 tbsp", [70, 2, 4, 5, 2], ["vegan", "vegetarian", "dip"], ["sesame"]),
  f("falafel", "Falafel", "3 pieces", [170, 7, 16, 9, 4], ["vegan", "vegetarian"], ["sesame"], "refrigerated", { allergenCertainty: "unknown" }),
  f("sushi_roll", "Sushi hand roll (salmon)", "1 roll", [200, 8, 32, 4, 1], ["japanese", "buy_and_eat"], ["fish", "soy", "sesame"], "buy_and_eat"),
  f("pho", "Pho (beef)", "1 bowl", [420, 30, 50, 10, 2], ["vietnamese", "takeaway"], [], "buy_and_eat", { allergenCertainty: "unknown" }),
  f("stirfry_tofu", "Tofu & vegetable stir-fry", "1 bowl", [350, 20, 25, 18, 6], ["vegan", "vegetarian", "asian"], ["soy"]),
  f("black_beans", "Black beans, canned & drained", "½ cup", [110, 7, 20, 0.5, 7], ["vegan", "budget", "shelf_stable"], [], "shelf_stable"),
  f("lentils_can", "Lentils, canned & drained", "½ cup", [100, 7, 16, 0.5, 5], ["vegan", "budget", "shelf_stable"], [], "shelf_stable"),
  f("quinoa", "Quinoa, cooked", "1 cup", [220, 8, 39, 3.5, 5], ["vegan", "vegetarian"]),
  f("sweet_potato", "Sweet potato, baked", "1 medium", [115, 2, 27, 0, 4], ["vegan", "vegetarian"]),
  f("salmon", "Salmon fillet, cooked", "120 g", [250, 26, 0, 16, 0], ["high_protein"], ["fish"]),
  f("peanut_butter", "Peanut butter", "1 tbsp", [95, 4, 3, 8, 1], ["vegan", "pantry"], ["peanut"], "shelf_stable"),
  f("almonds", "Almonds", "30 g", [175, 6, 2, 15, 3.5], ["vegan", "portable", "shelf_stable"], ["tree_nut"], "shelf_stable"),
  f("cheese", "Cheddar cheese", "1 slice (~20 g)", [80, 5, 0, 6.5, 0], ["vegetarian"], ["milk"]),
  f("cottage_cheese", "Cottage cheese", "½ cup", [100, 13, 4, 3, 0], ["vegetarian", "high_protein"], ["milk"]),
  f("edamame", "Edamame", "½ cup", [95, 9, 7, 4, 4], ["vegan", "high_protein"], ["soy"], "frozen"),
  f("orange", "Orange", "1 medium", [62, 1.2, 15, 0.2, 3], ["fruit", "portable", "vegan", "no_cook"], [], "shelf_stable"),
  f("rice_crackers", "Rice crackers", "25 g", [100, 2, 21, 1, 0.5], ["portable", "shelf_stable", "vegan"], [], "shelf_stable", { allergenCertainty: "unknown" }),
  f("water", "Water", "250 ml", [0, 0, 0, 0, 0], ["drink"], [], "shelf_stable"),
];

export const FOOD_BY_ID: Record<string, FoodItem> = Object.fromEntries(FOODS.map((x) => [x.id, x]));

// ---------------------------------------------------------------- allergy ---

export interface AllergyScreen {
  status: "ok" | "contains" | "uncertain";
  matched: string[];
  message?: string;
}

export function screenAllergens(food: Pick<FoodItem, "allergens" | "allergenCertainty" | "name">, allergies: Pick<Allergy, "allergen" | "label">[]): AllergyScreen {
  if (!allergies.length) return { status: "ok", matched: [] };
  const keys = new Set(allergies.map((a) => a.allergen));
  // gluten and wheat overlap
  const matched = food.allergens.filter((a) => keys.has(a) || (a === "wheat" && keys.has("gluten")) || (a === "gluten" && keys.has("wheat")));
  if (matched.length) return { status: "contains", matched, message: `Typically contains ${matched.join(", ")}.` };
  if (food.allergenCertainty !== "declared") {
    return {
      status: "uncertain",
      matched: [],
      message: food.allergenCertainty === "unknown" ? "Ingredient information is uncertain — DANG IT. can't confirm this is free of your allergens." : "Based on typical recipes only. Always check the label or ask the outlet.",
    };
  }
  return { status: "ok", matched: [] };
}

/** Strict filter used by every recommender: known allergen matches are never suggested. */
export function allergenSafeFoods<T extends Pick<FoodItem, "allergens" | "allergenCertainty" | "name">>(foods: T[], allergies: Pick<Allergy, "allergen" | "label">[]): T[] {
  return foods.filter((x) => screenAllergens(x, allergies).status !== "contains");
}

// ----------------------------------------------------------- meal templates -

export interface MealTemplate {
  id: string;
  name: string;
  slot: MealSlot[];
  items: { foodId: string; qty: number }[];
  prepMin: number;
  cookMin: number;
  difficulty: 1 | 2 | 3;
  costAUD: number; // rough estimate, labelled as such
  storage: "none" | "fridge" | "shelf_stable" | "buy_and_eat";
  reheating: "none" | "microwave" | "stovetop" | "optional";
  tags: string[];
  notes?: string;
}

export const MEAL_TEMPLATES: MealTemplate[] = [
  { id: "eggs_toast", name: "Two eggs, three egg whites & wholemeal toast", slot: ["breakfast"], items: [{ foodId: "egg_whole", qty: 2 }, { foodId: "egg_white", qty: 3 }, { foodId: "toast_wm", qty: 1 }], prepMin: 2, cookMin: 10, difficulty: 1, costAUD: 2.5, storage: "fridge", reheating: "none", tags: ["high_protein", "vegetarian", "budget"] },
  { id: "yoghurt_banana_whey", name: "High-protein yoghurt, banana & whey", slot: ["breakfast", "snack"], items: [{ foodId: "yoghurt_hp", qty: 1 }, { foodId: "banana", qty: 1 }, { foodId: "whey", qty: 0.5 }], prepMin: 2, cookMin: 0, difficulty: 1, costAUD: 3.5, storage: "fridge", reheating: "none", tags: ["no_cook", "under_5", "high_protein", "vegetarian"] },
  { id: "shake_milk_banana", name: "Protein shake with reduced-fat milk & banana", slot: ["breakfast", "snack"], items: [{ foodId: "whey", qty: 1 }, { foodId: "milk_rf", qty: 1 }, { foodId: "banana", qty: 1 }], prepMin: 3, cookMin: 0, difficulty: 1, costAUD: 2.5, storage: "fridge", reheating: "none", tags: ["no_cook", "under_5", "high_protein", "vegetarian"] },
  { id: "chicken_dal_rice", name: "Chicken, dal, rice & vegetables", slot: ["lunch", "dinner"], items: [{ foodId: "chicken_grilled", qty: 0.7 }, { foodId: "dal", qty: 1 }, { foodId: "rice_white", qty: 0.75 }, { foodId: "veg_frozen", qty: 1 }], prepMin: 10, cookMin: 25, difficulty: 2, costAUD: 5, storage: "fridge", reheating: "microwave", tags: ["indian", "high_protein", "meal_prep"] },
  { id: "roti_sabji_paneer", name: "Two rotis, sabji & paneer", slot: ["lunch", "dinner"], items: [{ foodId: "roti", qty: 2 }, { foodId: "sabji_mixed", qty: 1 }, { foodId: "paneer", qty: 0.8 }], prepMin: 10, cookMin: 20, difficulty: 2, costAUD: 4.5, storage: "fridge", reheating: "microwave", tags: ["indian", "vegetarian", "high_protein"] },
  { id: "roti_sabji_chicken", name: "Two rotis, sabji & tandoori chicken", slot: ["dinner"], items: [{ foodId: "roti", qty: 2 }, { foodId: "sabji_mixed", qty: 1 }, { foodId: "tandoori_chicken", qty: 1 }], prepMin: 10, cookMin: 25, difficulty: 2, costAUD: 5.5, storage: "fridge", reheating: "microwave", tags: ["indian", "high_protein"] },
  { id: "dal_rice_curd", name: "Dal, rice & curd", slot: ["lunch", "dinner"], items: [{ foodId: "dal_tadka", qty: 1 }, { foodId: "rice_white", qty: 1 }, { foodId: "curd", qty: 0.5 }], prepMin: 5, cookMin: 25, difficulty: 2, costAUD: 2.5, storage: "fridge", reheating: "microwave", tags: ["indian", "vegetarian", "budget"] },
  { id: "chicken_sandwich", name: "Chicken breast sandwich", slot: ["lunch"], items: [{ foodId: "sandwich_chicken", qty: 1 }], prepMin: 5, cookMin: 0, difficulty: 1, costAUD: 3.5, storage: "fridge", reheating: "none", tags: ["portable", "high_protein", "under_15"] },
  { id: "tenders_salad", name: "Air-fried tenders & salad", slot: ["lunch", "dinner"], items: [{ foodId: "tenders_airfried", qty: 1 }, { foodId: "salad_bag", qty: 1 }], prepMin: 3, cookMin: 12, difficulty: 1, costAUD: 4, storage: "fridge", reheating: "optional", tags: ["air_fryer", "under_15", "high_protein"] },
  { id: "pasta_chicken_t", name: "Pasta with lean chicken", slot: ["dinner"], items: [{ foodId: "pasta_chicken", qty: 1 }], prepMin: 10, cookMin: 15, difficulty: 2, costAUD: 4.5, storage: "fridge", reheating: "microwave", tags: ["high_protein", "meal_prep"] },
  { id: "pasta_mince_t", name: "Pasta with lean mince", slot: ["dinner"], items: [{ foodId: "pasta_mince", qty: 1 }], prepMin: 10, cookMin: 20, difficulty: 2, costAUD: 4.5, storage: "fridge", reheating: "microwave", tags: ["high_protein", "meal_prep"] },
  { id: "rice_chicken_veg", name: "Microwave rice, cooked chicken & frozen veg", slot: ["lunch", "dinner"], items: [{ foodId: "rice_microwave", qty: 0.5 }, { foodId: "roast_chicken", qty: 0.8 }, { foodId: "veg_frozen", qty: 1 }], prepMin: 3, cookMin: 4, difficulty: 1, costAUD: 5, storage: "fridge", reheating: "microwave", tags: ["microwave", "under_15", "high_protein", "low_energy"] },
  { id: "tuna_wraps", name: "Tuna & wholemeal wraps", slot: ["lunch"], items: [{ foodId: "wrap_tuna", qty: 1 }], prepMin: 5, cookMin: 0, difficulty: 1, costAUD: 3, storage: "fridge", reheating: "none", tags: ["no_cook", "under_15", "portable", "budget"] },
  { id: "ready_meal_t", name: "Supermarket ready-to-eat meal", slot: ["lunch", "dinner"], items: [{ foodId: "ready_meal", qty: 1 }], prepMin: 0, cookMin: 4, difficulty: 1, costAUD: 8, storage: "fridge", reheating: "microwave", tags: ["microwave", "under_5", "low_energy"] },
  { id: "khichdi_t", name: "Khichdi & raita", slot: ["dinner"], items: [{ foodId: "khichdi", qty: 1.5 }, { foodId: "raita", qty: 1 }], prepMin: 5, cookMin: 25, difficulty: 2, costAUD: 2, storage: "fridge", reheating: "microwave", tags: ["indian", "vegetarian", "budget"] },
  { id: "chole_rice", name: "Chole & rice", slot: ["lunch", "dinner"], items: [{ foodId: "chole", qty: 1 }, { foodId: "rice_white", qty: 1 }], prepMin: 10, cookMin: 25, difficulty: 2, costAUD: 2.5, storage: "fridge", reheating: "microwave", tags: ["indian", "vegan", "vegetarian", "budget"] },
  { id: "tofu_stirfry", name: "Tofu stir-fry & rice", slot: ["dinner"], items: [{ foodId: "stirfry_tofu", qty: 1 }, { foodId: "rice_brown", qty: 0.75 }], prepMin: 10, cookMin: 15, difficulty: 2, costAUD: 4, storage: "fridge", reheating: "microwave", tags: ["vegan", "vegetarian", "high_protein"] },
  { id: "bean_bowl", name: "Black bean & quinoa bowl", slot: ["lunch"], items: [{ foodId: "black_beans", qty: 1 }, { foodId: "quinoa", qty: 1 }, { foodId: "salad_bag", qty: 1 }], prepMin: 10, cookMin: 0, difficulty: 1, costAUD: 3, storage: "fridge", reheating: "none", tags: ["vegan", "vegetarian", "budget", "high_fibre"] },
  { id: "oats_pb", name: "Oats with banana & peanut butter", slot: ["breakfast"], items: [{ foodId: "oats", qty: 1 }, { foodId: "banana", qty: 1 }, { foodId: "peanut_butter", qty: 1 }], prepMin: 2, cookMin: 3, difficulty: 1, costAUD: 1.5, storage: "shelf_stable", reheating: "microwave", tags: ["vegan", "budget", "under_5"] },
  // On the Road (shelf-stable or buy-and-eat)
  { id: "road_tuna_crackers", name: "Tuna can, rice crackers & an apple", slot: ["lunch", "snack"], items: [{ foodId: "tuna_can", qty: 1 }, { foodId: "rice_crackers", qty: 1 }, { foodId: "apple", qty: 1 }], prepMin: 1, cookMin: 0, difficulty: 1, costAUD: 4, storage: "shelf_stable", reheating: "none", tags: ["on_the_road", "shelf_stable", "no_cook", "portable", "high_protein"] },
  { id: "road_bar_fruit", name: "Protein bar & fruit", slot: ["snack"], items: [{ foodId: "protein_bar", qty: 1 }, { foodId: "banana", qty: 1 }], prepMin: 0, cookMin: 0, difficulty: 1, costAUD: 3.5, storage: "shelf_stable", reheating: "none", tags: ["on_the_road", "shelf_stable", "no_cook", "portable"] },
  { id: "road_shaker", name: "Whey in a shaker — add water when you're ready", slot: ["snack"], items: [{ foodId: "whey", qty: 1 }], prepMin: 1, cookMin: 0, difficulty: 1, costAUD: 1.5, storage: "shelf_stable", reheating: "none", tags: ["on_the_road", "shelf_stable", "no_cook", "portable", "high_protein"], notes: "Keep the powder dry; mix with water just before drinking." },
  { id: "road_almonds_orange", name: "Almonds & an orange", slot: ["snack"], items: [{ foodId: "almonds", qty: 1 }, { foodId: "orange", qty: 1 }], prepMin: 0, cookMin: 0, difficulty: 1, costAUD: 2, storage: "shelf_stable", reheating: "none", tags: ["on_the_road", "shelf_stable", "no_cook", "portable"] },
  { id: "road_buy_salad", name: "Buy a chicken salad bowl and eat it straight away", slot: ["lunch"], items: [{ foodId: "salad_chicken", qty: 1 }], prepMin: 0, cookMin: 0, difficulty: 1, costAUD: 10, storage: "buy_and_eat", reheating: "none", tags: ["on_the_road", "buy_and_eat", "no_cook", "high_protein"], notes: "Perishable — eat soon after buying." },
  { id: "road_sub", name: "6-inch chicken sub", slot: ["lunch"], items: [{ foodId: "sub_chicken", qty: 1 }], prepMin: 0, cookMin: 0, difficulty: 1, costAUD: 10, storage: "buy_and_eat", reheating: "none", tags: ["on_the_road", "takeaway", "buy_and_eat"] },
  { id: "road_burrito_bowl", name: "Chicken burrito bowl", slot: ["lunch", "dinner"], items: [{ foodId: "burrito_bowl", qty: 1 }], prepMin: 0, cookMin: 0, difficulty: 1, costAUD: 17, storage: "buy_and_eat", reheating: "none", tags: ["on_the_road", "takeaway", "buy_and_eat", "high_protein"] },
];

export function templateNutrients(t: MealTemplate): Nutrients & { uncertain: boolean; allergens: string[] } {
  const out: Required<Pick<Nutrients, "kcal" | "protein" | "carbs" | "fat" | "fibre">> = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
  const allergens = new Set<string>();
  let uncertain = false;
  for (const { foodId, qty } of t.items) {
    const food = FOOD_BY_ID[foodId];
    if (!food) continue;
    out.kcal += (food.kcal ?? 0) * qty;
    out.protein += (food.protein ?? 0) * qty;
    out.carbs += (food.carbs ?? 0) * qty;
    out.fat += (food.fat ?? 0) * qty;
    out.fibre += (food.fibre ?? 0) * qty;
    food.allergens.forEach((a) => allergens.add(a));
    if (food.allergenCertainty === "unknown") uncertain = true;
  }
  const r = (n: number) => Math.round(n);
  return { kcal: r(out.kcal), protein: r(out.protein), carbs: r(out.carbs), fat: r(out.fat), fibre: r(out.fibre), uncertain, allergens: [...allergens] };
}

export function templateAllergyScreen(t: MealTemplate, allergies: Pick<Allergy, "allergen" | "label">[]): AllergyScreen {
  const n = templateNutrients(t);
  return screenAllergens({ allergens: n.allergens, allergenCertainty: n.uncertain ? "unknown" : "typical", name: t.name }, allergies);
}

export interface MealFilter {
  slot?: MealSlot;
  tags?: string[];
  maxMinutes?: number;
  noCook?: boolean;
  onTheRoad?: boolean;
  noFridge?: boolean;
  diet?: "vegetarian" | "vegan";
}

export function filterTemplates(all: MealTemplate[], allergies: Pick<Allergy, "allergen" | "label">[], f: MealFilter): MealTemplate[] {
  return all.filter((t) => {
    if (templateAllergyScreen(t, allergies).status === "contains") return false;
    if (f.slot && !t.slot.includes(f.slot)) return false;
    if (f.maxMinutes != null && t.prepMin + t.cookMin > f.maxMinutes) return false;
    if (f.noCook && t.cookMin > 0) return false;
    if (f.onTheRoad && !t.tags.includes("on_the_road")) return false;
    if (f.noFridge && t.storage === "fridge") return false;
    if (f.diet && !t.tags.includes(f.diet) && !(f.diet === "vegetarian" && t.tags.includes("vegan"))) return false;
    if (f.tags?.length && !f.tags.every((tag) => t.tags.includes(tag))) return false;
    return true;
  });
}

export const GROCERY_CATEGORIES = ["Produce", "Protein", "Dairy & eggs", "Bakery", "Pantry", "Frozen", "Drinks", "Other"];

export function groceryCategoryFor(food: FoodItem): string {
  if (food.tags.includes("fruit") || food.id.startsWith("salad") || food.id === "sweet_potato") return "Produce";
  if (food.allergens.includes("milk") || food.allergens.includes("egg")) return "Dairy & eggs";
  if (food.storage === "frozen") return "Frozen";
  if (food.tags.includes("high_protein")) return "Protein";
  if (food.allergens.includes("wheat")) return "Bakery";
  if (food.storage === "shelf_stable") return "Pantry";
  if (food.tags.includes("drink")) return "Drinks";
  return "Other";
}
