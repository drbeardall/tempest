import Link from "next/link";
import TempestApp from "../tempest-client";
export default function LegacyWeather() {
  return (
    <>
      <aside
        style={{
          padding: "16px 24px",
          background: "#122f3d",
          color: "#fff",
          fontSize: 16,
          lineHeight: 1.6,
        }}
      >
        <strong>Legacy weather prototype.</strong> Live basic forecasts and a
        fixed NOAA tide station are preserved. Other concept panels are labeled
        unavailable.{" "}
        <Link href="/" style={{ textDecoration: "underline" }}>
          Open the Veyentra app
        </Link>
        .
      </aside>
      <TempestApp />
    </>
  );
}
