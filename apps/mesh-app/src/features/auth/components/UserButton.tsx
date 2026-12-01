"use client";
import { Loader } from "@/components/Loader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useVoiceRoom } from "@/features/voice/store/useControl";
import { useVoiceRoomProps } from "@/features/voice/store/useVoiceRoomProps";
import { cn } from "@/lib/utils";
import { useAuthActions } from "@convex-dev/auth/react";
import { motion } from "framer-motion";
import { LogOut, PencilIcon, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { ImExit } from "react-icons/im";
import { errorToast, successToast } from "@/lib/toast";
import { useCurrentUser } from "../api/useCurrentUser";
import { useUpdateName } from "../api/useUpdateName";
import {
  ManualStatus,
  useUpdateManualStatus,
} from "../api/useUpdateManualStatus";

const STATUS_OPTIONS: Array<{
  value: ManualStatus;
  label: string;
  color: string;
}> = [
  { value: "online", label: "Online", color: "#7ed957" },
  { value: "idle", label: "Idle", color: "#ffde59" },
  { value: "dnd", label: "Do not disturb", color: "#ff6b6b" },
  { value: "offline", label: "Invisible", color: "#9ca3af" },
];

export const UserButton = () => {
  const { signOut } = useAuthActions();
  const { isLoading, userData } = useCurrentUser();
  const { updateManualStatus, isPending: isUpdatingStatus } =
    useUpdateManualStatus();

  const { updateName, isPending: isUpdatingName } = useUpdateName();
  const [isEditNameOpen, setIsEditNameOpen] = useState(false);
  const [nameValue, setNameValue] = useState("");

  const openEditName = () => {
    setNameValue(userData?.name ?? "");
    setIsEditNameOpen(true);
  };

  const handleNameSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = await updateName(nameValue);
    if (ok) {
      successToast("Name updated");
      setIsEditNameOpen(false);
    } else {
      errorToast("Failed to update name");
    }
  };

  const handleStatusChange = async (status: ManualStatus) => {
    const ok = await updateManualStatus(status);
    if (!ok) errorToast("Failed to update status");
  };

  // Voice control states
  const [isInCall, setIsInCall] = useState(false); // Set to true to show the indicator

  const { setProps } = useVoiceRoomProps();

  const { isActive: roomActive, setIsActive: setRoomActive } = useVoiceRoom();

  const handleLeaveRoom = () => {
    setRoomActive(false);
    setProps({
      channelId: undefined,
      serverId: undefined,
      friendId: undefined,
      type: undefined,
      audio: undefined,
      video: undefined,
    });
  };

  useEffect(() => {
    setIsInCall(roomActive);
  }, [roomActive]);

  if (isLoading) {
    return <Loader message="Loading user..." />;
  }

  if (!userData) {
    return null;
  }

  const { image, name } = userData;
  const avatarFallback = name?.charAt(0).toUpperCase();

  const nameToNumber = (name || "Anonymous")
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);

  const hue = Math.abs(nameToNumber) % 360;
  const color = `hsl(${hue},80%,60%)`;

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          className={cn("outline-none relative ", isInCall && "mr-2")}>
          <div className="relative">
            {/* Call Indicator */}
            {isInCall && (
              <motion.div
                className="absolute -top-2 -right-2 size-6 bg-[#7ed957] border-3 border-black rounded-full shadow-[2px_2px_0px_0px_#000000] flex items-center justify-center z-10"
                animate={{
                  scale: [1, 1.1, 1],
                }}
                transition={{
                  duration: 2,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: "easeInOut",
                }}>
                <Phone className="size-3 text-black" />
              </motion.div>
            )}

            <Avatar className="size-12 relative overflow-hidden font-mono font-black text-xl rounded-xl flex items-center justify-center border-4 border-black transition-all duration-200 shadow-[2px_2px_0px_0px_#000000] hover:shadow-[4px_4px_0px_0px_#000000] hover:border-black">
              <AvatarImage
                alt={name}
                src={image || "/placeholder.svg"}
                className="rounded-lg"
              />
              <AvatarFallback
                className="text-white font-mono font-black text-lg rounded-lg"
                style={{ backgroundColor: color }}>
                {avatarFallback}
              </AvatarFallback>
            </Avatar>
          </div>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="center"
          side="top"
          className="w-72 ml-2 bg-white border-6 border-black shadow-[8px_8px_0px_0px_#000000] rounded-2xl p-4 mb-4">
          {/* User Info Section */}
          <div className="flex items-center gap-3 p-3 bg-[#fffce9] border-4 border-black rounded-xl shadow-[2px_2px_0px_0px_#000000] mb-4">
            <Avatar className="size-14 border-3 border-black rounded-xl shadow-[2px_2px_0px_0px_#000000]">
              <AvatarImage
                src={image || "/placeholder.svg"}
                className="rounded-lg"
              />
              <AvatarFallback
                className="text-white font-mono font-black text-lg rounded-lg"
                style={{ backgroundColor: color }}>
                {avatarFallback}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-mono font-black text-black uppercase tracking-wide text-base">
                {name}
              </p>
              <p className="font-mono font-bold text-gray-600 text-sm normal-case">
                {isInCall
                  ? "In a call"
                  : (STATUS_OPTIONS.find(
                      (o) => o.value === userData.manualStatus,
                    )?.label ?? "Online")}
              </p>
            </div>
          </div>

          {isInCall && (
            <div className="space-y-3 mb-4">
              {/*Leave Call */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}>
                <Button
                  onClick={() => handleLeaveRoom()}
                  className="w-full bg-red-400 hover:bg-red-500 flex items-center justify-between p-4 border-4 border-black rounded-xl shadow-[3px_3px_0px_0px_#000000] hover:shadow-[4px_4px_0px_0px_#000000] transition-all duration-200">
                  <div className="flex items-center gap-3">
                    <ImExit />
                    <span className="font-mono font-black uppercase tracking-wide text-sm">
                      Leave Call
                    </span>
                  </div>
                </Button>
              </motion.div>
            </div>
          )}

          {/* Edit Name */}
          <DropdownMenuItem
            onSelect={openEditName}
            className="font-mono font-bold text-black rounded-xl px-4 py-2 mb-2 cursor-pointer transition-colors border-3 border-transparent hover:border-black hover:bg-[#fffce9]">
            <PencilIcon className="size-4 mr-3" />
            <span className="uppercase tracking-wide text-sm">Edit name</span>
          </DropdownMenuItem>

          {/* Status Section */}
          <div className="space-y-1 mb-2">
            {STATUS_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                disabled={isUpdatingStatus}
                onSelect={(e) => {
                  e.preventDefault();
                  handleStatusChange(option.value);
                }}
                className={cn(
                  "font-mono font-bold text-black rounded-xl px-4 py-2 cursor-pointer transition-colors border-3 border-transparent hover:border-black hover:bg-[#fffce9]",
                  (userData.manualStatus ?? "online") === option.value &&
                    "border-black bg-[#fffce9] shadow-[2px_2px_0px_0px_#000000]",
                )}>
                <span
                  className="size-3 rounded-full border-2 border-black mr-3"
                  style={{ backgroundColor: option.color }}
                />
                <span className="uppercase tracking-wide text-sm">
                  {option.label}
                </span>
              </DropdownMenuItem>
            ))}
          </div>

          <Separator className="border-2 border-black my-4" />

          {/* Logout Section */}
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <DropdownMenuItem
              onClick={() => signOut()}
              className="font-mono font-bold text-black hover:bg-red-100 rounded-xl p-4 cursor-pointer transition-colors border-3 border-transparent hover:border-black hover:shadow-[3px_3px_0px_0px_#000000] w-full">
              <LogOut className="size-5 mr-3" />
              <span className="uppercase tracking-wide">Log out</span>
            </DropdownMenuItem>
          </motion.div>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isEditNameOpen} onOpenChange={setIsEditNameOpen}>
        <DialogContent className="bg-white border-6 border-black shadow-[8px_8px_0px_0px_#000000] rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-mono font-black text-xl text-black uppercase tracking-wide">
              Edit your name
            </DialogTitle>
          </DialogHeader>
          <form className="space-y-6" onSubmit={handleNameSubmit}>
            <Input
              value={nameValue}
              disabled={isUpdatingName}
              required
              autoFocus
              minLength={1}
              maxLength={32}
              placeholder="Your display name"
              onChange={(e) => setNameValue(e.target.value)}
              className="border-4 border-black rounded-xl font-mono font-bold shadow-[4px_4px_0px_0px_#000000] focus:shadow-[6px_6px_0px_0px_#5170ff] focus:border-[#5170ff] transition-all duration-200"
            />
            <DialogFooter className="gap-3">
              <DialogClose asChild>
                <Button
                  type="button"
                  className="bg-white text-black font-mono font-bold py-3 px-6 border-4 border-black uppercase tracking-wide shadow-[4px_4px_0px_0px_#000000] hover:shadow-[6px_6px_0px_0px_#000000] rounded-xl transition-all hover:scale-102 hover:bg-gray-50"
                  disabled={isUpdatingName}>
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                className="bg-[#5170ff] text-white font-mono font-bold py-3 px-6 border-4 border-black uppercase tracking-wide shadow-[4px_4px_0px_0px_#000000] hover:shadow-[6px_6px_0px_0px_#000000] rounded-xl transition-all hover:scale-102 hover:bg-[#4060ef]"
                disabled={isUpdatingName || !nameValue.trim()}>
                {isUpdatingName ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
