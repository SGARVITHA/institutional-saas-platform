export interface MembershipNotification {
  to: string;
  fullName: string;
  role: string;
  tenantName: string;
}

export interface EmailProvider {
  sendMembershipAdded(notification: MembershipNotification): Promise<void>;
}

export class ConsoleEmailProvider implements EmailProvider {
  async sendMembershipAdded(notification: MembershipNotification): Promise<void> {
    console.info(
      `[EmailProvider:console] Membership added for ${notification.to} (${notification.fullName}) as ${notification.role} in ${notification.tenantName}`
    );
  }
}
