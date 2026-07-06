import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata = { title: "Sign in — DocsTranslator" };

export default function LoginPage() {
  return (
    <Card className="glass shadow-2xl animate-fade-in">
      <CardHeader className="text-center space-y-2 pb-2">
        <CardTitle className="text-3xl">Welcome back</CardTitle>
        <CardDescription>Sign in to your DocsTranslator account</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <AuthForm mode="login" />
      </CardContent>
    </Card>
  );
}
