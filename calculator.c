#include<stdio.h>

int main() {
    int a, b, result;
    char op;
    printf("Enter two integers: ");
    scanf("%d %d", &a , &b);
    printf("Enter an operator (+, -, *, /): ");
    scanf(" %c", &op);

    switch (op) {
        case '+': 
            result = a + b;
            printf("Sum of %d and %d is %d\n", a, b, result);
            break;
        case '-':
            result = a - b;
            printf("difference of %d and %d is %d\n", a, b, result);
            break;
        case '*':
            result = a * b;
            printf("Product of %d and %d is %d\n", a, b, result);
            break;
        case '/':
            result = a / b;
            printf("Division of %d and %d is %d\n", a, b, result);
            break;
        default:
            printf("Invalid input\n");
        
        

    }
}