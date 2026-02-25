import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useProjectStore } from "../store/useProjectStore";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { Plus, Video, Settings, Trash2, Wand2 } from "lucide-react";
import { injectDemoProject } from "../lib/demoSeed";

export default function Projects() {
  const { projects, loadProjectsList, createProject, deleteProject, isLoading } = useProjectStore();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    loadProjectsList();
  }, [loadProjectsList]);

  const handleCreate = async () => {
    if (!newProjectName.trim()) return;
    await createProject(newProjectName);
    setNewProjectName("");
    setIsDialogOpen(false);
  };

  const handleCreateDemo = async () => {
    const id = await injectDemoProject();
    navigate(`/editor/${id}`);
  };

  return (
    <div className="container mx-auto p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">YouTube Automation Studio</h1>
          <p className="text-muted-foreground mt-2">Manage your video projects</p>
        </div>
        <div className="flex gap-4">
          <Button variant="outline" asChild>
            <Link to="/settings">
              <Settings className="w-4 h-4 mr-2" /> Settings
            </Link>
          </Button>
          
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" /> New Project
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Project</DialogTitle>
                <DialogDescription>
                  Enter a name for your new video project.
                </DialogDescription>
              </DialogHeader>
              <div className="py-4">
                <Input
                  placeholder="e.g. 10 stoic quotes"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreate}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button variant="outline" className="gap-2" onClick={handleCreateDemo}>
             <Wand2 className="w-4 h-4" /> Load Demo Data
          </Button>

        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="text-center py-24 border-2 border-dashed rounded-lg bg-muted/20">
          <Video className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No projects yet</h3>
          <p className="text-muted-foreground mt-1 mb-4">Create your first project to get started.</p>
          <Button onClick={() => setIsDialogOpen(true)}><Plus className="w-4 h-4 mr-2" /> Create Project</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {projects.map((project) => (
            <Card key={project.id} className="flex flex-col">
              <CardHeader>
                <CardTitle>{project.name}</CardTitle>
                <CardDescription>
                  Created: {new Date(project.createdAt).toLocaleDateString()}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                <div className="text-sm text-muted-foreground space-y-1">
                  <div>Scenes: {project.scenes.length}</div>
                  <div className="line-clamp-2 text-xs opacity-75 mt-2">
                    {project.script || "No script added yet"}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between border-t pt-4">
                <Button variant="outline" size="sm" onClick={() => {
                  if (confirm("Are you sure you want to delete this project?")) {
                    deleteProject(project.id);
                  }
                }}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
                <Button asChild size="sm">
                  <Link to={`/editor/${project.id}`}>Open Editor</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
