import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import ReviewPage from "./App";
import Landing from "./Landing";
import { navigate, usePath } from "./router";
import "./styles.css";
import "./landing.css";

function Root() {
  const path = usePath().replace(/\/+$/, "") || "/";
  const review = path === "/review";
  useEffect(() => {
    document.title = review ? "Review a request | BriefReady" : "BriefReady: from a vague client message to a trustworthy brief";
    // Move focus to the new page's main area so keyboard and screen reader users start there.
    if (window.history.state?.nav) document.getElementById("main")?.focus({ preventScroll: true });
  }, [review]);
  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      {review ? <ReviewPage /> : <Landing onStart={() => navigate("/review")} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
