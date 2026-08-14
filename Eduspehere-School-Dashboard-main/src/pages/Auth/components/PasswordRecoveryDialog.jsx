/* eslint-disable react/prop-types */
import React from "react";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { useForgotPassword } from "../hooks/useLogin";

const PasswordRecoveryDialog = ({ children }) => {
  const formRef = React.useRef();
  const {
    forgotPasswordForm,
    onSubmit,
    isForgotPasswordPending,
    open,
    setOpen,
  } = useForgotPassword();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Forgot Password</DialogTitle>
          <DialogDescription>
            Don&apos;t worry, just enter your email address and we&apos;ll send you a link
            to reset your password.
          </DialogDescription>
        </DialogHeader>
        <Form {...forgotPasswordForm}>
          <form
            onSubmit={(e) => {
              e.stopPropagation();
              forgotPasswordForm.handleSubmit(onSubmit)(e);
            }}
            ref={formRef}
            id="forgot-password-form"
            className="space-y-2"
          >
            <FormField
              control={forgotPasswordForm.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="name@school.example"
                      type="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              disabled={isForgotPasswordPending}
              form="forgot-password-form"
              className="w-full"
            >
              {isForgotPasswordPending ? "Sending..." : "Send"}
              {isForgotPasswordPending && (
                <LoadingSpinner spinnerColor="text-white" />
              )}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default PasswordRecoveryDialog;
