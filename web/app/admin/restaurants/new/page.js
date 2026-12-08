import PageHeader from '@/components/PageHeader';
import RestaurantForm from '@/components/RestaurantForm';

export default function NewRestaurant() {
  return (
    <>
      <PageHeader title="Add new restaurant" subtitle="Enter the restaurant details. Its ID and display link are created for you." />
      <RestaurantForm mode="create" />
    </>
  );
}
