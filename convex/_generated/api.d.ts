/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agent from "../agent.js";
import type * as agent_calls from "../agent/calls.js";
import type * as agent_cost from "../agent/cost.js";
import type * as agent_finish from "../agent/finish.js";
import type * as agent_gemini from "../agent/gemini.js";
import type * as agent_plan from "../agent/plan.js";
import type * as agent_prompt from "../agent/prompt.js";
import type * as agent_recipe from "../agent/recipe.js";
import type * as agent_retry from "../agent/retry.js";
import type * as agent_schemas from "../agent/schemas.js";
import type * as agent_tools from "../agent/tools.js";
import type * as auth from "../auth.js";
import type * as demo from "../demo.js";
import type * as ephemeral from "../ephemeral.js";
import type * as http from "../http.js";
import type * as itemRows from "../itemRows.js";
import type * as items from "../items.js";
import type * as products from "../products.js";
import type * as recipes from "../recipes.js";
import type * as seed_catalog from "../seed/catalog.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agent: typeof agent;
  "agent/calls": typeof agent_calls;
  "agent/cost": typeof agent_cost;
  "agent/finish": typeof agent_finish;
  "agent/gemini": typeof agent_gemini;
  "agent/plan": typeof agent_plan;
  "agent/prompt": typeof agent_prompt;
  "agent/recipe": typeof agent_recipe;
  "agent/retry": typeof agent_retry;
  "agent/schemas": typeof agent_schemas;
  "agent/tools": typeof agent_tools;
  auth: typeof auth;
  demo: typeof demo;
  ephemeral: typeof ephemeral;
  http: typeof http;
  itemRows: typeof itemRows;
  items: typeof items;
  products: typeof products;
  recipes: typeof recipes;
  "seed/catalog": typeof seed_catalog;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
