
import React, { useState } from "react";
import { useAppContext } from "../context/AppContext";

export default function AI() {
  const { addToCart } = useAppContext();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [serverResp, setServerResp] = useState(null);
  const [autoAddMode, setAutoAddMode] = useState(true);
  const [addedCount, setAddedCount] = useState(0);

const API_BASE = import.meta.env.VITE_API_BASE;

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function handleSuggest() {
    setError(null);
    setServerResp(null);
    setAddedCount(0);

    const trimmed = (prompt || "").trim();
    if (!trimmed) {
      setError("Type a dish or recipe first");
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/ai/ingredients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),

      });

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`Server error ${resp.status}: ${txt}`);
      }

      const json = await resp.json();
      setServerResp(json);

      if (autoAddMode && Array.isArray(json.toAutoAdd) && json.toAutoAdd.length > 0) {
        let success = 0;

  
        for (const item of json.toAutoAdd) {
          try {
           
            addToCart(item.productId);


            await wait(40);
            success++;
          } catch (err) {
            console.error("addToCart failed:", err, item);
          }
        }

        setAddedCount(success);
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to fetch suggestions");
    } finally {
      setLoading(false);
    }
  }

  const hasResults = Array.isArray(serverResp?.rawIngredients) && serverResp.rawIngredients.length > 0;

  return (
    <div className="max-w-4xl mx-auto mt-12 p-4">
      <p className="text-2xl font-medium uppercase">AI Assistant — Add Ingredients</p>
      <p className="text-sm text-primary">
        Note: Please review and adjust your cart after receiving AI suggestions, as the recommendations may not always be fully accurate.
      </p>

      <div
        className={`
          bg-gradient-to-r from-green-100 to-blue-100 rounded-lg mx-auto mt-6
          transition-all duration-500 ease-in-out
          ${hasResults ? "min-h-[44vh] py-10 flex flex-col justify-start" : "min-h-[72vh] py-20 flex flex-col justify-end"}
        `}
      >
        <div className="max-w-full mx-6 md:mx-12 bg-white p-6 border border-gray-300 rounded shadow-sm transform transition-transform duration-400">
          {error && <div className="text-red-600 mb-2">{error}</div>}

          {serverResp ? (
            <div className="mt-2 space-y-4">
              <div className="text-sm text-gray-700">AI raw ingredients:</div>

              <div className="p-3 bg-gray-100 border rounded">
                {hasResults ? (
                  <ul className="space-y-1 font-mono text-sm list-disc list-inside">
                    {serverResp.rawIngredients.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-500">No suggestions yet — try "Suggest ingredients".</p>
                )}
              </div>

              <div className="flex gap-3">
                {!autoAddMode && serverResp.toAutoAdd?.length > 0 && (
                  <button
                    onClick={() => {
                      let success = 0;
                      for (const it of serverResp.toAutoAdd) {
                        try {
                          addToCart(it.productId);
                          success++;
                        } catch (e) {
                          console.error(e);
                        }
                      }
                      setAddedCount(success);
                    }}
                    className="px-4 py-2 bg-indigo-600 text-white rounded"
                  >
                    Add suggested items to cart
                  </button>
                )}

                <button
                  onClick={() => {
                    setServerResp(null);
                    setAddedCount(0);
                    setError(null);
                  }}
                  className="px-3 py-2 border rounded"
                >
                  Clear
                </button>
              </div>

              {addedCount > 0 && <div className="text-sm text-green-700">Added {addedCount} items to cart.</div>}
              {serverResp.message && <div className="text-xs text-gray-500">{serverResp.message}</div>}
            </div>
          ) : null}

          <div className="mt-4">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Type a dish or recipe and press Suggest"
              className="w-full border border-gray-300 px-3 py-2 rounded outline-none mb-2"
            />

            <div className="flex items-center gap-3 mb-3">
              <button onClick={handleSuggest} disabled={loading} className="px-4 py-2 bg-primary text-white rounded">
                {loading ? "Working…" : "Suggest ingredients"}
              </button>

              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  className="h-5 w-5 border border-gray-300 rounded-md"
                  type="checkbox"
                  checked={autoAddMode}
                  onChange={(e) => setAutoAddMode(e.target.checked)}
                />
                <span className="text-gray-500">Auto-add in-stock items</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
