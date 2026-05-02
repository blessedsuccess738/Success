import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListApiKeys,
  getListApiKeysQueryKey,
  useCreateApiKey,
  useDeleteApiKey,
} from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Copy, Check, Key, Plus, Trash2, Eye, EyeOff } from "lucide-react";

export default function AdminApiKeysPage() {
  const [isAuthenticated] = useState(sessionStorage.getItem("admin_auth") === "true");
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKey, setRevealedKey] = useState<{ name: string; key: string } | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: keys, isLoading } = useListApiKeys({ query: { enabled: isAuthenticated } });
  const createKey = useCreateApiKey();
  const deleteKey = useDeleteApiKey();

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <p className="text-muted-foreground">Access denied. Please log in from the admin panel.</p>
      </div>
    );
  }

  const handleCreate = () => {
    if (!newKeyName.trim()) return;
    createKey.mutate(
      { data: { name: newKeyName.trim() } },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({ queryKey: getListApiKeysQueryKey() });
          setNewKeyName("");
          setRevealedKey({ name: data.name, key: data.secretKey });
          toast({ title: "API key created", description: "Save the secret key — it will only be shown once." });
        },
        onError: () => toast({ variant: "destructive", title: "Failed to create API key" }),
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteKey.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListApiKeysQueryKey() });
          toast({ title: "API key deleted" });
        },
      }
    );
  };

  const handleCopy = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">API Keys</h1>
          <p className="text-muted-foreground">Manage credentials for external API access to SUCCESS DEV.</p>
        </div>

        {/* API Endpoint Info */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-sm font-mono">Public API Endpoint</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 font-mono text-sm">
              <div className="flex items-center gap-3">
                <span className="text-muted-foreground w-16">POST</span>
                <code className="text-primary">/api/chat/completions</code>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-muted-foreground w-16">Header</span>
                <code className="text-foreground/80">Authorization: Bearer {"<your-api-key>"}</code>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-muted-foreground w-16">Body</span>
                <code className="text-foreground/80">{"{ model, messages, stream? }"}</code>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Revealed Key (one-time) */}
        {revealedKey && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2 text-primary">
                <Key className="w-4 h-4" />
                New Key Created: {revealedKey.name}
              </CardTitle>
              <CardDescription>This is the only time the full key will be shown. Save it now.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-sm font-mono bg-background px-3 py-2 rounded border border-border text-primary break-all">
                  {revealedKey.key}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(revealedKey.key);
                    toast({ title: "Copied to clipboard" });
                  }}
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRevealedKey(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Create New Key */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create New Key</CardTitle>
            <CardDescription>Give your key a descriptive name.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-3">
              <Input
                data-testid="input-key-name"
                placeholder="e.g. Production App, Dev Testing"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                className="font-mono"
              />
              <Button
                data-testid="button-create-key"
                onClick={handleCreate}
                disabled={!newKeyName.trim() || createKey.isPending}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Create
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Keys List */}
        <div className="space-y-3">
          {isLoading ? (
            [1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)
          ) : (keys ?? []).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground border border-dashed border-border rounded-xl">
              <Key className="w-8 h-8 mx-auto mb-3 opacity-40" />
              <p>No API keys yet. Create one above.</p>
            </div>
          ) : (
            (keys ?? []).map((key) => (
              <Card key={key.id} data-testid={`api-key-${key.id}`} className="group">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Key className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm">{key.name}</p>
                        <div className="flex items-center gap-2">
                          <code className="text-xs font-mono text-muted-foreground">{key.keyPrefix}</code>
                          <button
                            onClick={() => handleCopy(key.keyPrefix, key.id)}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            {copiedId === key.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="text-xs text-muted-foreground">Created</p>
                        <p className="text-xs">{new Date(key.createdAt).toLocaleDateString()}</p>
                      </div>
                      <div className={`text-xs px-2 py-0.5 rounded-full font-mono ${key.isActive ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
                        {key.isActive ? "active" : "inactive"}
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete API Key</AlertDialogTitle>
                            <AlertDialogDescription>
                              Delete "{key.name}"? This cannot be undone. Any apps using this key will stop working.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive hover:bg-destructive/90"
                              onClick={() => handleDelete(key.id)}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
