import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  return (
    <div style={{ maxWidth: "420px", margin: "48px auto" }}>
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: "20px" }}>Sign in to Newsroom Desk</h1>
        <p className="muted">Enter your newsroom email and password.</p>
        <LoginForm />
      </div>
    </div>
  );
}
