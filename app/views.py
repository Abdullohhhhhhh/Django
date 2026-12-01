from django.shortcuts import render, get_object_or_404

from app.models import ProductModel


# Create your views here.
def index(request):
    products = ProductModel.objects.all()
    context = {'products': products}
    return render(request, 'app/index.html', context)


def product(request, pk):
    product = get_object_or_404(ProductModel, pk=pk)
    context = {'product': product}
    return render(request, 'app/products.html', context)

def portfolio(request):
    products = ProductModel.objects.all()
    context = {'products': products}
    return render(request, 'app/portfolio.html', context)