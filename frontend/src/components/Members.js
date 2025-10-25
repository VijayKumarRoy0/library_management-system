import { useState, useEffect } from "react";
import axios from "axios";
import { API } from "../App";
import Layout from "./Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Users as UsersIcon, DollarSign } from "lucide-react";

function Members({ user, onLogout }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");

  useEffect(() => {
    fetchMembers();
  }, []);

  const fetchMembers = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMembers(response.data);
    } catch (error) {
      toast.error("Failed to load members");
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API}/users/${selectedMember.id}/pay-fine`,
        null,
        {
          params: { amount: parseFloat(paymentAmount) },
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      toast.success("Payment processed successfully");
      setPaymentDialog(false);
      setPaymentAmount("");
      fetchMembers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Payment failed");
    }
  };

  const openPaymentDialog = (member) => {
    setSelectedMember(member);
    setPaymentAmount(member.fines_owed.toString());
    setPaymentDialog(true);
  };

  if (loading) {
    return (
      <Layout user={user} onLogout={onLogout}>
        <div className="flex items-center justify-center h-64">
          <div className="text-xl text-gray-600">Loading...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout user={user} onLogout={onLogout}>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-4xl font-bold text-gray-800 mb-2" style={{ fontFamily: 'Playfair Display' }} data-testid="members-title">
            Member Management
          </h1>
          <p className="text-gray-600">View and manage library members</p>
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle>All Members</CardTitle>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <div className="text-center py-12" data-testid="no-members-message">
                <UsersIcon className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">No members found</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="members-grid">
                {members.map((member) => (
                  <Card key={member.id} className="card-hover" data-testid={`member-card-${member.id}`}>
                    <CardHeader>
                      <CardTitle className="text-lg">{member.name}</CardTitle>
                      <p className="text-sm text-gray-600">{member.email}</p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-sm space-y-1">
                        <p className="text-gray-600">
                          <span className="font-medium">Joined:</span>{" "}
                          {new Date(member.created_at).toLocaleDateString()}
                        </p>
                        <p className="text-gray-600">
                          <span className="font-medium">Fines Owed:</span>{" "}
                          <span className={member.fines_owed > 0 ? "text-red-600 font-semibold" : "text-green-600"}>
                            ${member.fines_owed.toFixed(2)}
                          </span>
                        </p>
                      </div>
                      {member.fines_owed > 0 && (
                        <Button
                          onClick={() => openPaymentDialog(member)}
                          data-testid={`pay-fine-${member.id}`}
                          size="sm"
                          className="w-full bg-green-600 hover:bg-green-700"
                        >
                          <DollarSign className="w-4 h-4 mr-1" />
                          Process Payment
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={paymentDialog} onOpenChange={setPaymentDialog}>
          <DialogContent data-testid="payment-dialog" aria-describedby="payment-form-description">
            <DialogHeader>
              <DialogTitle>Process Fine Payment</DialogTitle>
            </DialogHeader>
            <p id="payment-form-description" className="sr-only">
              Process a member's fine payment by entering the payment amount
            </p>
            <form onSubmit={handlePayment} className="space-y-4" data-testid="payment-form">
              <div className="space-y-2">
                <Label>Member</Label>
                <Input value={selectedMember?.name || ""} disabled />
              </div>
              <div className="space-y-2">
                <Label>Total Fines</Label>
                <Input value={`$${selectedMember?.fines_owed.toFixed(2) || 0}`} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Payment Amount</Label>
                <Input
                  id="amount"
                  data-testid="payment-amount-input"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedMember?.fines_owed}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" data-testid="payment-submit-button" className="w-full bg-green-600 hover:bg-green-700">
                Process Payment
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

export default Members;
