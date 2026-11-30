export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/features", "/how-it-works", "/roles", "/contact", "/login"],
        disallow: [
          "/dashboard",
          "/question-bank",
          "/blueprints",
          "/papers",
          "/moderation",
          "/assessments",
          "/results",
          "/item-analysis",
          "/users-courses",
          "/api/",
        ],
      },
    ],
  };
}
