import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata = { title: "Create account — DocsTranslator" };

export default function RegisterPage() {
  return (
    <Card className="glass shadow-2xl animate-fade-in">
      <CardHeader className="text-center space-y-2 pb-2">
        <CardTitle className="text-3xl">Create an account</CardTitle>
        <CardDescription>
          Start translating documents in seconds — free, no API key needed.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <AuthForm mode="register" />
      </CardContent>
    </Card>
  );
}
