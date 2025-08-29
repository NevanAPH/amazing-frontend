

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "react-hot-toast";
import { 
  Search, 
  Filter, 
  Eye, 
  ChevronLeft, 
  ChevronRight,
  AlertCircle,
  Plus,
  Edit,
  Trash2,
  Save,
  Package
} from "lucide-react";

import { Products as ProductsAPI, Token } from "@/lib/api/http";
import { UnauthorizedError } from "@/lib/errors/http";
import type { Product } from "@/types/product";
import type { NestedKeyOf } from "@/types";

import { WebSidebar } from "@/components/web-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

type FilterKey = NestedKeyOf<Product>;
type ProductFormData = Omit<Product, 'id' | 'meta'>;

export default function Products() {
  const queryClient = useQueryClient();
  
  const [currentPage, setCurrentPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKey, setFilterKey] = useState<FilterKey | "">("");
  const [filterValue, setFilterValue] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  
  const limit = 20;

  // Handle unauthorized errors globally
  const handleError = (error: any) => {
    if (error instanceof UnauthorizedError) {
      Token.delete();
      toast.error("Session expired. Please login again.");
      window.location.href = "/login";
    } else {
      const errorMessage = error?.response?.data?.message || error?.message || "An error occurred";
      toast.error(errorMessage);
    }
  };

  // Form for add/edit
  const { register, handleSubmit, formState: { errors }, reset, setValue } = useForm<ProductFormData>();

  // Main products query
  const {
    data: productsData,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ["products", currentPage, searchQuery, filterKey, filterValue],
    queryFn: async () => {
      const skip = currentPage * limit;
      
      if (searchQuery) {
        return ProductsAPI.search(searchQuery, limit, skip);
      } else if (filterKey && filterValue) {
        return ProductsAPI.filter(filterKey as any, filterValue as any, limit, skip);
      } else {
        return ProductsAPI.list(limit, skip);
      }
    },
    retry: (failureCount, error) => {
      if (error instanceof UnauthorizedError) return false;
      return failureCount < 3;
    },
  });

  // Add product mutation
  const addProductMutation = useMutation({
    mutationFn: (productData: ProductFormData) => ProductsAPI.add(productData),
    onSuccess: (newProduct) => {
      toast.success("Product added successfully!");
      setShowAddForm(false);
      reset();
      
      // Optimistically update the cache
      queryClient.setQueryData(
        ["products", currentPage, searchQuery, filterKey, filterValue],
        (oldData: any) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            products: [newProduct, ...oldData.products.slice(0, limit - 1)],
            total: oldData.total + 1
          };
        }
      );
    },
    onError: handleError,
  });

  // Update product mutation
  const updateProductMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ProductFormData> }) => 
      ProductsAPI.update(id, data),
    onSuccess: (updatedProduct) => {
      toast.success("Product updated successfully!");
      setEditingProduct(null);
      reset();
      
      // Optimistically update the cache
      queryClient.setQueryData(
        ["products", currentPage, searchQuery, filterKey, filterValue],
        (oldData: any) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            products: oldData.products.map((product: Product) =>
              product.id === updatedProduct.id ? updatedProduct : product
            )
          };
        }
      );
    },
    onError: handleError,
  });

  // Delete product mutation
  const deleteProductMutation = useMutation({
    mutationFn: (id: number) => ProductsAPI.delete(id),
    onSuccess: (deletedProduct) => {
      toast.success("Product deleted successfully!");
      setShowDeleteConfirm(null);
      
      // Optimistically update the cache
      queryClient.setQueryData(
        ["products", currentPage, searchQuery, filterKey, filterValue],
        (oldData: any) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            products: oldData.products.filter((product: Product) => product.id !== deletedProduct.id),
            total: oldData.total - 1
          };
        }
      );
    },
    onError: handleError,
  });

  // Handle errors from queries
  useEffect(() => {
    if (error) {
      handleError(error);
    }
  }, [error]);

  const totalPages = productsData ? Math.ceil(productsData.total / limit) : 0;

  const handleSearch = (value: string) => {
    setSearchQuery(value);
    setFilterKey("");
    setFilterValue("");
    setCurrentPage(0);
  };

  const handleFilter = (key: FilterKey, value: string) => {
    setFilterKey(key);
    setFilterValue(value);
    setSearchQuery("");
    setCurrentPage(0);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setFilterKey("");
    setFilterValue("");
    setCurrentPage(0);
  };

  const handleProductDetails = async (productId: number) => {
    try {
      const product = await ProductsAPI.show(productId);
      setSelectedProduct(product);
    } catch (error) {
      handleError(error);
    }
  };

  const handleAddProduct = (data: ProductFormData) => {
    addProductMutation.mutate(data);
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    // Fill form with existing data
    Object.keys(product).forEach((key) => {
      if (key !== 'id' && key !== 'meta') {
        setValue(key as keyof ProductFormData, (product as any)[key]);
      }
    });
  };

  const handleUpdateProduct = (data: ProductFormData) => {
    if (!editingProduct) return;
    updateProductMutation.mutate({ id: editingProduct.id, data });
  };

  const handleDeleteProduct = (id: number) => {
    deleteProductMutation.mutate(id);
  };

  // Popular filter options
  const filterOptions = [
    { label: "Category", key: "category" as FilterKey, values: ["beauty", "fragrances", "furniture", "groceries"] },
    { label: "Brand", key: "brand" as FilterKey, values: ["Essence", "Glamour Beauty", "Velvet Touch", "Chic Cosmetics"] },
    { label: "Availability", key: "availabilityStatus" as FilterKey, values: ["In Stock", "Low Stock", "Out of Stock"] },
  ];

  return (
    <WebSidebar>
      <div className="p-6">
        {/* Add Product Button */}
        <div className="mb-6 flex justify-end">
          <Button onClick={() => setShowAddForm(true)} className="flex items-center gap-2">
            <Plus size={16} />
            Add Product
          </Button>
        </div>

        {/* Search and Filter Controls */}
        <Card className="mb-6">
          <CardContent className="">
            <div className="flex flex-col md:flex-row gap-4">
              {/* Search */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search products..."
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Filters */}
              <div className="flex gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="flex items-center gap-2">
                      <Filter size={16} />
                      Filter
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {filterOptions.map((option) => (
                      <DropdownMenu key={option.key}>
                        <DropdownMenuTrigger asChild>
                          <DropdownMenuItem>{option.label}</DropdownMenuItem>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right">
                          {option.values.map((value) => (
                            <DropdownMenuItem
                              key={value}
                              onClick={() => handleFilter(option.key, value)}
                            >
                              {value}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                {(searchQuery || filterKey) && (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Active Filters Display */}
            {(searchQuery || filterKey) && (
              <div className="mt-3 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <span>Active:</span>
                {searchQuery && (
                  <span className="bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded">
                    Search: "{searchQuery}"
                  </span>
                )}
                {filterKey && filterValue && (
                  <span className="bg-green-100 dark:bg-green-900 px-2 py-1 rounded">
                    {filterKey}: "{filterValue}"
                  </span>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Products List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>
                Products List
                {productsData && (
                  <span className="text-sm font-normal text-gray-500 ml-2">
                    ({productsData.total} total)
                  </span>
                )}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 border rounded">
                    <Skeleton className="h-16 w-16 rounded" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <div className="flex gap-2">
                      <Skeleton className="h-8 w-16" />
                      <Skeleton className="h-8 w-16" />
                      <Skeleton className="h-8 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <p className="text-red-600 dark:text-red-400">Failed to load products</p>
                <Button onClick={() => refetch()} className="mt-2">
                  Try Again
                </Button>
              </div>
            ) : productsData?.products.length === 0 ? (
              <div className="text-center py-8">
                <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 dark:text-gray-400">No products found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {productsData?.products.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center gap-4 p-4 border rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  >
                    <img
                      src={product.thumbnail}
                      alt={product.title}
                      className="h-16 w-16 rounded object-cover"
                    />
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900 dark:text-white">
                        {product.title}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                        {product.description}
                      </p>
                      <div className="flex items-center gap-4 mt-1">
                        <span className="text-lg font-bold text-green-600">${product.price}</span>
                        <span className="text-sm text-gray-500">{product.category}</span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          product.availabilityStatus === 'In Stock' 
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : product.availabilityStatus === 'Low Stock'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        }`}>
                          {product.availabilityStatus}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleProductDetails(product.id)}
                        className="flex items-center gap-1"
                      >
                        <Eye size={14} />
                        View
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditProduct(product)}
                        className="flex items-center gap-1"
                      >
                        <Edit size={14} />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowDeleteConfirm(product.id)}
                        className="flex items-center gap-1 text-red-600 hover:text-red-700"
                      >
                        <Trash2 size={14} />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {productsData && totalPages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-6 border-t">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Page {currentPage + 1} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                    disabled={currentPage === 0}
                    className="flex items-center gap-1"
                  >
                    <ChevronLeft size={14} />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.min(totalPages - 1, currentPage + 1))}
                    disabled={currentPage >= totalPages - 1}
                    className="flex items-center gap-1"
                  >
                    Next
                    <ChevronRight size={14} />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Product Modal */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Product</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(handleAddProduct)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  {...register("title", { required: "Title is required" })}
                  className={errors.title ? "border-red-500" : ""}
                />
                {errors.title && (
                  <p className="text-sm text-red-500">{errors.title.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="category">Category *</Label>
                <Input
                  id="category"
                  {...register("category", { required: "Category is required" })}
                  className={errors.category ? "border-red-500" : ""}
                />
                {errors.category && (
                  <p className="text-sm text-red-500">{errors.category.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="price">Price *</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  {...register("price", { 
                    required: "Price is required",
                    valueAsNumber: true,
                    min: { value: 0, message: "Price must be positive" }
                  })}
                  className={errors.price ? "border-red-500" : ""}
                />
                {errors.price && (
                  <p className="text-sm text-red-500">{errors.price.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="brand">Brand</Label>
                <Input
                  id="brand"
                  {...register("brand")}
                />
              </div>

              <div>
                <Label htmlFor="stock">Stock *</Label>
                <Input
                  id="stock"
                  type="number"
                  {...register("stock", { 
                    required: "Stock is required",
                    valueAsNumber: true,
                    min: { value: 0, message: "Stock must be non-negative" }
                  })}
                  className={errors.stock ? "border-red-500" : ""}
                />
                {errors.stock && (
                  <p className="text-sm text-red-500">{errors.stock.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="thumbnail">Thumbnail URL</Label>
                <Input
                  id="thumbnail"
                  {...register("thumbnail")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                {...register("description", { required: "Description is required" })}
                className={errors.description ? "border-red-500" : ""}
                rows={3}
              />
              {errors.description && (
                <p className="text-sm text-red-500">{errors.description.message}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addProductMutation.isPending}>
                {addProductMutation.isPending ? (
                  <div className="flex items-center gap-2">
                    Adding...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Save size={16} />
                    Add Product
                  </div>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Product Modal */}
      <Dialog open={!!editingProduct} onOpenChange={() => setEditingProduct(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(handleUpdateProduct)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  {...register("title", { required: "Title is required" })}
                  className={errors.title ? "border-red-500" : ""}
                />
                {errors.title && (
                  <p className="text-sm text-red-500">{errors.title.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="category">Category *</Label>
                <Input
                  id="category"
                  {...register("category", { required: "Category is required" })}
                  className={errors.category ? "border-red-500" : ""}
                />
                {errors.category && (
                  <p className="text-sm text-red-500">{errors.category.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="price">Price *</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  {...register("price", { 
                    required: "Price is required",
                    valueAsNumber: true,
                    min: { value: 0, message: "Price must be positive" }
                  })}
                  className={errors.price ? "border-red-500" : ""}
                />
                {errors.price && (
                  <p className="text-sm text-red-500">{errors.price.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="brand">Brand</Label>
                <Input
                  id="brand"
                  {...register("brand")}
                />
              </div>

              <div>
                <Label htmlFor="stock">Stock *</Label>
                <Input
                  id="stock"
                  type="number"
                  {...register("stock", { 
                    required: "Stock is required",
                    valueAsNumber: true,
                    min: { value: 0, message: "Stock must be non-negative" }
                  })}
                  className={errors.stock ? "border-red-500" : ""}
                />
                {errors.stock && (
                  <p className="text-sm text-red-500">{errors.stock.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="thumbnail">Thumbnail URL</Label>
                <Input
                  id="thumbnail"
                  {...register("thumbnail")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                {...register("description", { required: "Description is required" })}
                className={errors.description ? "border-red-500" : ""}
                rows={3}
              />
              {errors.description && (
                <p className="text-sm text-red-500">{errors.description.message}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setEditingProduct(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateProductMutation.isPending}>
                {updateProductMutation.isPending ? (
                  <div className="flex items-center gap-2">
                    Updating...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Save size={16} />
                    Update Product
                  </div>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Product Details Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={() => setSelectedProduct(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Product Details</DialogTitle>
          </DialogHeader>
          {selectedProduct && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="flex gap-6">
                <img
                  src={selectedProduct.thumbnail}
                  alt={selectedProduct.title}
                  className="h-32 w-32 rounded object-cover"
                />
                <div className="flex-1">
                  <h2 className="text-xl font-semibold">{selectedProduct.title}</h2>
                  <p className="text-gray-600 dark:text-gray-400 mt-1">{selectedProduct.description}</p>
                  <div className="flex items-center gap-4 mt-3">
                    <span className="text-2xl font-bold text-green-600">${selectedProduct.price}</span>
                    <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded text-sm">
                      {selectedProduct.category}
                    </span>
                    <span className={`px-2 py-1 rounded text-sm ${
                      selectedProduct.availabilityStatus === 'In Stock' 
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        : selectedProduct.availabilityStatus === 'Low Stock'
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                        : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {selectedProduct.availabilityStatus}
                    </span>
                  </div>
                </div>
              </div>

              {/* Product Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-medium mb-3">Product Information</h3>
                  <div className="space-y-2 text-sm">
                    <p><span className="font-medium">Brand:</span> {selectedProduct.brand}</p>
                    <p><span className="font-medium">SKU:</span> {selectedProduct.sku}</p>
                    <p><span className="font-medium">Weight:</span> {selectedProduct.weight} kg</p>
                    <p><span className="font-medium">Stock:</span> {selectedProduct.stock} units</p>
                    <p><span className="font-medium">Rating:</span> ⭐ {selectedProduct.rating}/5</p>
                    <p><span className="font-medium">Discount:</span> {selectedProduct.discountPercentage}%</p>
                  </div>
                </div>

                <div>
                  <h3 className="font-medium mb-3">Specifications</h3>
                  <div className="space-y-2 text-sm">
                    <p><span className="font-medium">Dimensions:</span> {selectedProduct.dimensions.width} × {selectedProduct.dimensions.height} × {selectedProduct.dimensions.depth} cm</p>
                    <p><span className="font-medium">Warranty:</span> {selectedProduct.warrantyInformation}</p>
                    <p><span className="font-medium">Shipping:</span> {selectedProduct.shippingInformation}</p>
                    <p><span className="font-medium">Return Policy:</span> {selectedProduct.returnPolicy}</p>
                    <p><span className="font-medium">Min Order:</span> {selectedProduct.minimumOrderQuantity} units</p>
                  </div>
                </div>
              </div>

              {/* Tags */}
              {selectedProduct.tags.length > 0 && (
                <div>
                  <h3 className="font-medium mb-2">Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.tags.map((tag, index) => (
                      <span key={index} className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-sm">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviews */}
              {selectedProduct.reviews.length > 0 && (
                <div>
                  <h3 className="font-medium mb-3">Reviews ({selectedProduct.reviews.length})</h3>
                  <div className="space-y-3 max-h-40 overflow-y-auto">
                    {selectedProduct.reviews.map((review, index) => (
                      <div key={index} className="border-l-2 border-gray-200 dark:border-gray-700 pl-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-sm">{review.reviewerName}</span>
                          <span className="text-yellow-500">{"⭐".repeat(review.rating)}</span>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{review.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Images */}
              {selectedProduct.images.length > 0 && (
                <div>
                  <h3 className="font-medium mb-3">Images</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {selectedProduct.images.map((image, index) => (
                      <img
                        key={index}
                        src={image}
                        alt={`${selectedProduct.title} ${index + 1}`}
                        className="h-20 w-20 rounded object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!showDeleteConfirm} onOpenChange={() => setShowDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
          </DialogHeader>
          <p className="text-gray-600 dark:text-gray-400">
            Are you sure you want to delete this product? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => showDeleteConfirm && handleDeleteProduct(showDeleteConfirm)}
              disabled={deleteProductMutation.isPending}
            >
              {deleteProductMutation.isPending ? (
                <div className="flex items-center gap-2">
                  Deleting...
                </div>
              ) : (
                "Delete Product"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </WebSidebar>
  );
}
