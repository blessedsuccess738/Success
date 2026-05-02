import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.get("/search", async (req, res): Promise<void> => {
  const query = req.query.q as string;
  if (!query) {
    res.status(400).json({ error: "Missing query parameter q" });
    return;
  }

  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1&skip_disambig=1`;
    const response = await fetch(url);
    const data = await response.json() as any;

    const results: { title: string; url: string; snippet: string }[] = [];

    if (data.AbstractText) {
      results.push({
        title: data.Heading ?? query,
        url: data.AbstractURL ?? "",
        snippet: data.AbstractText,
      });
    }

    for (const r of (data.RelatedTopics ?? [])) {
      if (r.FirstURL && r.Text) {
        results.push({
          title: r.Text.split(" - ")[0] ?? r.Text,
          url: r.FirstURL,
          snippet: r.Text,
        });
      }
      if (results.length >= 8) break;
    }

    res.json({ query, results });
  } catch (err) {
    req.log.error({ err }, "Search error");
    res.status(500).json({ error: "Search failed" });
  }
});

export default router;
