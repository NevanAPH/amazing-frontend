

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { 
  Search, 
  Filter, 
  Eye, 
  ChevronLeft, 
  ChevronRight,
  AlertCircle
} from "lucide-react";

import { Users as UsersAPI, Token } from "@/lib/api/http";
import { UnauthorizedError } from "@/lib/errors/http";
import type { User } from "@/types/user";
import type { NestedKeyOf } from "@/types";

import { WebSidebar } from "@/components/web-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

type FilterKey = NestedKeyOf<User>;

export default function Users() {
  const [currentPage, setCurrentPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKey, setFilterKey] = useState<FilterKey | "">("");
  const [filterValue, setFilterValue] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  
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

  // Main users query with search, filter, and pagination
  const {
    data: usersData,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ["users", currentPage, searchQuery, filterKey, filterValue],
    queryFn: async () => {
      const skip = currentPage * limit;
      
      if (searchQuery) {
        return UsersAPI.search(searchQuery, limit, skip);
      } else if (filterKey && filterValue) {
        return UsersAPI.filter(filterKey as any, filterValue as any, limit, skip);
      } else {
        return UsersAPI.list(limit, skip);
      }
    },
    retry: (failureCount, error) => {
      if (error instanceof UnauthorizedError) return false;
      return failureCount < 3;
    },
  });

  // Handle errors from queries
  useEffect(() => {
    if (error) {
      handleError(error);
    }
  }, [error]);

  const totalPages = usersData ? Math.ceil(usersData.total / limit) : 0;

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

  const handleUserDetails = async (userId: number) => {
    try {
      const user = await UsersAPI.show(userId);
      setSelectedUser(user);
    } catch (error) {
      handleError(error);
    }
  };

  // Popular filter options
  const filterOptions = [
    { label: "Gender", key: "gender" as FilterKey, values: ["male", "female"] },
    { label: "Role", key: "role" as FilterKey, values: ["admin", "moderator", "user"] },
    { label: "Hair Color", key: "hair.color" as FilterKey, values: ["Brown", "Black", "Blonde", "Red"] },
    { label: "Eye Color", key: "eyeColor" as FilterKey, values: ["Brown", "Blue", "Green", "Hazel"] },
  ];

  return (
    <WebSidebar>
      <div className="p-6">
        {/* Search and Filter Controls */}
        <Card className="mb-6">
          <CardContent>
            <div className="flex flex-col md:flex-row gap-4">
              {/* Search */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search users..."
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

        {/* Users List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>
                Users List
                {usersData && (
                  <span className="text-sm font-normal text-gray-500 ml-2">
                    ({usersData.total} total)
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
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                    <Skeleton className="h-8 w-20" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <p className="text-red-600 dark:text-red-400">Failed to load users</p>
                <Button onClick={() => refetch()} className="mt-2">
                  Try Again
                </Button>
              </div>
            ) : usersData?.users.length === 0 ? (
              <div className="text-center py-8">
                <Eye className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 dark:text-gray-400">No users found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {usersData?.users.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center gap-4 p-4 border rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  >
                    <img
                      src={user.image}
                      alt={`${user.firstName} ${user.lastName}`}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900 dark:text-white">
                        {user.firstName} {user.lastName}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {user.email} • {user.role}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleUserDetails(user.id)}
                      className="flex items-center gap-2"
                    >
                      <Eye size={14} />
                      View
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {usersData && totalPages > 1 && (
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

      {/* User Details Modal */}
      <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="flex items-center gap-4">
                <img
                  src={selectedUser.image}
                  alt={`${selectedUser.firstName} ${selectedUser.lastName}`}
                  className="h-20 w-20 rounded-full object-cover"
                />
                <div>
                  <h2 className="text-xl font-semibold">
                    {selectedUser.firstName} {selectedUser.lastName}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400">{selectedUser.email}</p>
                  <span className="inline-block bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded text-sm mt-1">
                    {selectedUser.role}
                  </span>
                </div>
              </div>

              {/* Personal Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="font-medium mb-2">Personal Information</h3>
                  <div className="space-y-2 text-sm">
                    <p><span className="font-medium">Age:</span> {selectedUser.age}</p>
                    <p><span className="font-medium">Gender:</span> {selectedUser.gender}</p>
                    <p><span className="font-medium">Birth Date:</span> {selectedUser.birthDate}</p>
                    <p><span className="font-medium">Phone:</span> {selectedUser.phone}</p>
                    <p><span className="font-medium">Username:</span> {selectedUser.username}</p>
                  </div>
                </div>

                <div>
                  <h3 className="font-medium mb-2">Physical Attributes</h3>
                  <div className="space-y-2 text-sm">
                    <p><span className="font-medium">Height:</span> {selectedUser.height} cm</p>
                    <p><span className="font-medium">Weight:</span> {selectedUser.weight} kg</p>
                    <p><span className="font-medium">Eye Color:</span> {selectedUser.eyeColor}</p>
                    <p><span className="font-medium">Hair:</span> {selectedUser.hair.color} {selectedUser.hair.type}</p>
                    <p><span className="font-medium">Blood Group:</span> {selectedUser.bloodGroup}</p>
                  </div>
                </div>
              </div>

              {/* Address */}
              <div>
                <h3 className="font-medium mb-2">Address</h3>
                <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded text-sm">
                  <p>{selectedUser.address.address}</p>
                  <p>{selectedUser.address.city}, {selectedUser.address.state} {selectedUser.address.postalCode}</p>
                  <p>{selectedUser.address.country}</p>
                </div>
              </div>

              {/* Professional Information */}
              <div>
                <h3 className="font-medium mb-2">Professional</h3>
                <div className="space-y-2 text-sm">
                  <p><span className="font-medium">Company:</span> {selectedUser.company.name}</p>
                  <p><span className="font-medium">Department:</span> {selectedUser.company.department}</p>
                  <p><span className="font-medium">Title:</span> {selectedUser.company.title}</p>
                  <p><span className="font-medium">University:</span> {selectedUser.university}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </WebSidebar>
  );
}
