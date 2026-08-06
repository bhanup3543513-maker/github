#include<stdio.h>

int main()
{
    printf("ATM Management System\n");

    int total_balance = 10000;
    int pin = 1234;
    int user_pin;

    printf("\nEnter your pin: ");
    scanf("%d",&user_pin);

    if(user_pin != pin)
    {
        printf("Wrong PIN");
        return 0;
    }


    while(1)
    {
        printf("\n--------------------\n");
        printf("1. Check Balance\n");
        printf("2. Withdraw Money\n");
        printf("3. Deposit Money\n");
        printf("4. Exit\n");

        int choice;
        printf("Enter your choice: ");
        scanf("%d",&choice);


        switch(choice)
        {
            case 1:
                printf("Your Balance: %d\n", total_balance);
                break;


            case 2:
                {
                    int withdraw_amount;
                    printf("Enter amount: ");
                    scanf("%d",&withdraw_amount);

                    if(withdraw_amount <= total_balance)
                    {
                        total_balance -= withdraw_amount;
                        printf("Withdraw Successful\n");
                    }
                    else
                    {
                        printf("Insufficient Balance\n");
                    }
                }
                break;


            case 3:
                {
                    int deposit_amount;
                    printf("Enter amount: ");
                    scanf("%d",&deposit_amount);

                    total_balance += deposit_amount;
                    printf("Deposit Successful\n");
                }
                break;


            case 4:
                printf("Thank You For Using ATM");
                return 0;


            default:
                printf("Invalid Choice");
        }
    }

    return 0;
}