"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  createCategorySchema,
  type CreateCategoryInput,
} from "../schemas/product.schema";
import type { CatalogCategory } from "../services/products.service";

type CategoriesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CatalogCategory[];
  onCreateCategory: (input: CreateCategoryInput) => Promise<boolean>;
};

export function CategoriesDialog({
  open,
  onOpenChange,
  categories,
  onCreateCategory,
}: CategoriesDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateCategoryInput>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const submitHandler = async (values: CreateCategoryInput) => {
    const ok = await onCreateCategory(values);
    if (ok) reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="size-4 text-primary" />
            Categorías del catálogo
          </DialogTitle>
          <DialogDescription>
            Organiza tus productos y servicios para filtrarlos más rápido.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-56 overflow-y-auto rounded-lg border border-border">
          <ul className="divide-y divide-border">
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{cat.name}</p>
                  {cat.description && (
                    <p className="truncate text-xs text-muted-foreground">
                      {cat.description}
                    </p>
                  )}
                </div>
                <Badge variant="secondary" className="shrink-0 font-mono text-[10px] tabular-nums">
                  {cat.productCount}
                </Badge>
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-3" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cat-name" className="text-xs font-medium text-foreground">
              Nueva categoría
            </label>
            <Input
              id="cat-name"
              placeholder="Ej. Regalos y Envolturas"
              disabled={isSubmitting}
              {...register("name")}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cat-desc" className="text-xs font-medium text-foreground">
              Descripción breve (opcional)
            </label>
            <Input
              id="cat-desc"
              placeholder="Ej. Bolsas de regalo, moños y tarjetas"
              disabled={isSubmitting}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cerrar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="animate-spin" /> : <Plus className="size-4" />}
              Agregar categoría
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
