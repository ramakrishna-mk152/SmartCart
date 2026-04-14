
import express from "express";
import Fuse from "fuse.js";
import Product from "../models/Product.js";

const router = express.Router();


const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
const FUZZY_THRESHOLD = Number(process.env.FUZZY_THRESHOLD ?? 0.40);
const FUZZY_ACCEPT_SCORE = Number(process.env.FUZZY_ACCEPT_SCORE ?? 0.28);
const CATALOG_CACHE_MS = Number(process.env.AI_CATALOG_CACHE_MS ?? 60 * 1000); 


let catalogCache = { ts: 0, catalog: null, fuse: null };



function normalizeToken(t) {
  if (!t) return "";
  let s = String(t).toLowerCase().trim();
  s = s.replace(/[^a-z0-9\s]/g, " "); 
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/\b(of|the|a|an|and|for)\b/g, "").trim();

  s = s.replace(/\b(\w{4,})s\b/g, "$1");
  return s;
}

function containsWholeWord(productName, token) {
  if (!productName || !token) return false;

  const escaped = String(token).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


  const re = new RegExp("\\b" + escaped + "\\b", "i");
  return re.test(productName);
}

function categoryToArray(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((c) => {
        if (c == null) return "";
        if (typeof c === "string") return c.trim().toLowerCase();
        if (typeof c === "object") {
          if ("name" in c && typeof c.name === "string") return c.name.trim().toLowerCase();
          try {
            return String(c).toLowerCase();
          } catch {
            return "";
          }
        }
        return String(c).trim().toLowerCase();
      })
      .filter(Boolean);
  }
  if (typeof raw === "object") {
    if ("name" in raw && typeof raw.name === "string") return [raw.name.trim().toLowerCase()];
    try {
      return [String(raw).trim().toLowerCase()].filter(Boolean);
    } catch {
      return [];
    }
  }
  return [String(raw).trim().toLowerCase()].filter(Boolean);
}

function buildCatalogFromProducts(products) {
  return products.map((p) => {
    const stock = typeof p.stock === "number" ? p.stock : p.inStock ? 10 : 0;

    const desc = Array.isArray(p.description) ? p.description.join(" ") : String(p.description || "");
    const nameTokens = p.name ? p.name.toLowerCase().split(/\s+/).slice(0, 8) : [];
    const descTokens = desc ? desc.toLowerCase().split(/\s+/).slice(0, 8) : [];

    const categoryArray = categoryToArray(p.category ?? p.categories ?? []);

    const categoryTokens = categoryArray.slice(0, 4);


    const rawAliases = Array.isArray(p.aliases) ? p.aliases.map(String) : [];
    const aliasesSet = new Set([
      ...rawAliases,
      ...nameTokens,
      ...descTokens,
      ...categoryTokens,
    ].filter(Boolean).map((a) => String(a).toLowerCase()));

    const aliases = [...aliasesSet];

    return {
      id: String(p._id),
      name: p.name ?? "",
      stock,
      price: Number(p.offerPrice ?? p.price ?? 0),
      aliases,
    };
  });
}

async function getCatalogAndFuse() {
  const now = Date.now();
  if (catalogCache.catalog && now - catalogCache.ts < CATALOG_CACHE_MS) {
    return { catalog: catalogCache.catalog, fuse: catalogCache.fuse, cached: true };
  }


  const products = await Product.find({}, { name: 1, description: 1, category: 1, offerPrice: 1, price: 1, inStock: 1, stock: 1, aliases: 1 }).lean();


  if (!Array.isArray(products) || products.length === 0) {
    catalogCache = { ts: now, catalog: [], fuse: null };
    return { catalog: [], fuse: null, cached: false };
  }

  const catalog = buildCatalogFromProducts(products);
  const fuse = new Fuse(catalog, { keys: ["name", "aliases"], threshold: FUZZY_THRESHOLD });

  catalogCache = { ts: now, catalog, fuse, ts: now };
  return { catalog, fuse, cached: false };
}


async function safeFetch(url, opts) {
  if (typeof global.fetch === "function") {
    return global.fetch(url, opts);
  }
  const { default: nodeFetch } = await import("node-fetch");
  return nodeFetch(url, opts);
}

async function callOpenAIForIngredients(prompt) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY missing in env");
  const system = `
Return ONLY a JSON array of ingredient names (strings).
Use INDIAN grocery names and common Indian food terminology.
Do NOT use American terms like "beets" or "cilantro".
Examples of Indian naming:
- "beets" → "Beetroot"
- "cilantro" → "Coriander"
- "green onions" → "Spring Onion"
- "bell pepper" → "Capsicum"
Return ONLY ingredient names, nothing else.
`;
  const user = `
Dish: "${prompt}"
Return a JSON array of ingredient names using INDIAN grocery terminology.
Example: ["Beetroot","Milk","Sugar"].
`;

  const resp = await safeFetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      max_tokens: 200,
      temperature: 0.0,
    }),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "<no body>");
    const err = new Error(`OpenAI error ${resp.status}: ${txt}`);
    err.status = resp.status;
    throw err;
  }

  const json = await resp.json().catch(() => null);
  const text = json?.choices?.[0]?.message?.content ?? "";


  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim());
  } catch {
    const m = text.match(/\[[\s\S]*\]/);
    if (m) {
      try {
        const parsed = JSON.parse(m[0]);
        if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim());
      } catch {}
    }
  }


  return text
    .split(",")
    .map((x) => x.replace(/["'\[\]]/g, "").trim())
    .filter(Boolean);
}

function mapIngredientsToProductsSafer(ingredients, catalog, fuse) {
  const hasFuse = !!fuse && typeof fuse.search === "function";

  return ingredients.map((raw) => {
    const requestedName = String(raw).trim();
    const token = normalizeToken(requestedName);

    const exact = catalog.find((p) => p.name.toLowerCase() === token || String(p.id).toLowerCase() === token);
    if (exact) {
      return {
        requestedName,
        matched: true,
        productId: exact.id,
        productName: exact.name,
        qtyToAdd: exact.stock > 0 ? 1 : 0,
        inStock: exact.stock > 0,
        priceSnapshot: exact.price,
        matchScore: 0,
        matchSource: "exact",
      };
    }

    const contains = catalog.find((p) => containsWholeWord(p.name, token));
    if (contains) {
      return {
        requestedName,
        matched: true,
        productId: contains.id,
        productName: contains.name,
        qtyToAdd: contains.stock > 0 ? 1 : 0,
        inStock: contains.stock > 0,
        priceSnapshot: contains.price,
        matchScore: 0.05,
        matchSource: "contains",
      };
    }

    if (hasFuse) {
      const res = fuse.search(requestedName, { limit: 1, includeScore: true });
      if (res && res.length > 0) {
        const best = res[0];
        const score = typeof best.score === "number" ? best.score : 1;
        const candidate = best.item;
        const candidateHasToken = containsWholeWord(candidate.name, token);

        if (score <= FUZZY_ACCEPT_SCORE || candidateHasToken) {
          return {
            requestedName,
            matched: true,
            productId: candidate.id,
            productName: candidate.name,
            qtyToAdd: candidate.stock > 0 ? 1 : 0,
            inStock: candidate.stock > 0,
            priceSnapshot: candidate.price,
            matchScore: score,
            matchSource: "fuzzy",
          };
        }
      }
    }

    return { requestedName, matched: false, matchSource: "none" };
  });
}



router.post("/ingredients", async (req, res) => {
  const { prompt } = req.body ?? {};
  if (!prompt || typeof prompt !== "string") return res.status(400).json({ error: "Missing prompt string" });

  try {
    const { catalog, fuse, cached } = await getCatalogAndFuse();


    const rawIngredients = await callOpenAIForIngredients(prompt);


    const mapped = mapIngredientsToProductsSafer(rawIngredients, catalog, fuse);

  
    const toAutoAdd = mapped
      .filter(
        (m) =>
          m.matched &&
          m.inStock &&
          (m.matchSource === "exact" ||
            m.matchSource === "contains" ||
            (m.matchSource === "fuzzy" && (m.matchScore ?? 1) <= FUZZY_ACCEPT_SCORE))
      )
      .map((m) => ({ productId: m.productId, quantity: m.qtyToAdd ?? 1, name: m.productName, price: m.priceSnapshot }));

    return res.json({
      prompt,
      cached,
      rawIngredients,
      mapped,
      toAutoAdd,
      message: `Mapped ${mapped.filter((x) => x.matched && x.inStock).length} in-stock items`,
    });
  } catch (err) {
    console.error("ai-ingredients error:", err);
    if (err?.status) return res.status(502).json({ error: "Upstream OpenAI error", detail: String(err).slice(0, 200) });
    return res.status(500).json({ error: "Server error", detail: String(err).slice(0, 200) });
  }
});

export default router;
